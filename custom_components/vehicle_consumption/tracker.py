"""Vehicle Consumption: distance, fuel and energy used, trips, months, refuels and charges of one vehicle.

The tracker only sees levels (litres or kWh in the tank / battery) and the odometer, never a flow:
- a level that drops is consumption (`ref - new`), and the drop becomes the new reference;
- a level that rises by at least the threshold is a refuel / charge, and the rise becomes the new reference;
- a smaller rise is sensor noise (temperature, slope, recalibration): the reference stays, so the next drop is
  measured from the level before the noise and nothing is counted twice.
Distance is the odometer delta. A trip starts when the odometer moves and ends `trip_gap` minutes after it last
moved; a trip, a month and the total are deltas of the same accumulators (distance, fuel, energy, cost).
Cost is counted when the fuel / energy is consumed, at the price of that moment.

With a home charger energy counter, home charges are measured at the charger (losses included): a session is the
counter going up, until it has not moved for `CHARGER_SESSION_GAP`; a battery rise while the counter moves is that
session, not another charge. Battery rises while the charger is idle stay charges of their own (away from home).
"""

from __future__ import annotations

import logging
from collections.abc import Callable, Iterable
from copy import deepcopy
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta
from functools import partial
from typing import Any

from homeassistant.const import ATTR_UNIT_OF_MEASUREMENT, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, HomeAssistant, State, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    CHARGER_OVERLAP,
    CHARGER_SESSION_GAP,
    CONF_BATTERY_CAPACITY,
    CONF_BATTERY_ENERGY,
    CONF_BATTERY_LEVEL,
    CONF_CHARGE_THRESHOLD,
    CONF_CHARGER_ENERGY,
    CONF_CO2_ELECTRICITY,
    CONF_DEVICE_ID,
    CONF_ELECTRICITY_PRICE,
    CONF_ELECTRICITY_PRICE_ENTITY,
    CONF_FUEL_LEVEL,
    CONF_FUEL_PRICE,
    CONF_FUEL_PRICE_ENTITY,
    CONF_FUEL_QUANTITY,
    CONF_FUEL_TYPE,
    CONF_ODOMETER,
    CONF_REFUEL_THRESHOLD,
    CONF_TANK_CAPACITY,
    CONF_TRIP_GAP,
    CONF_UNITS,
    DEFAULT_CHARGE_THRESHOLD,
    DEFAULT_CO2_ELECTRICITY,
    DEFAULT_FUEL_TYPE,
    DEFAULT_HISTORY_DAYS,
    DEFAULT_REFUEL_THRESHOLD,
    DEFAULT_TRIP_GAP,
    DOMAIN,
    ESTIMATE_STEPS,
    ESTIMATE_WINDOW_KM,
    EVENT_TRIP_ENDED,
    FUEL_CO2,
    HISTORY_DAYS,
    KIND_ELECTRIC,
    KIND_FUEL,
    KIND_PLUGIN_HYBRID,
    MAX_CHARGER_STEP,
    MAX_EVENTS,
    MAX_MONTHS,
    MAX_ODOMETER_JUMP,
    MAX_SPEED,
    MAX_STORED,
    MAX_TRIPS,
    MIN_DISTANCE,
    SAVE_DELAY,
    SENSOR_KEYS,
    STORAGE_KEY,
    STORAGE_VERSION,
    TRIP_REOPEN_WINDOW,
    UNITS_IMPERIAL,
    UNITS_METRIC,
)
from .fuel_price import PriceHistory, async_fuel_price_entity, async_is_settled, async_knows_fuel, async_price_history
from .lease import Lease, to_miles

_LOGGER = logging.getLogger(__name__)

KM_PER_MILE = 1.609344
LITERS_PER_GALLON = 3.785411784  # US gallon
# Rises of the same refuel / charge reported in steps (a car charging reports every few minutes) are merged
# into one event while nothing was consumed in between and the previous step is this recent.
MERGE_WINDOW = timedelta(hours=12)
# Trip gap while replaying hourly statistics: one reading an hour, so an hour still is not a stop yet.
HOURLY_TRIP_GAP = timedelta(minutes=61)
# Stored as `history_imported`: a store with an older version (or `true`, before 0.2.2) is imported again once.
HISTORY_IMPORT_VERSION = 2
# A replay never replaces tracked figures it has less of: below them by more than this (km, L, kWh, %; for the fuel
# and the energy, also this share of them: hourly means of a level are not exact), the recorded history misses
# readings and the tracked figures stay. The distance comes from the odometer, exact in both: no share.
REPLAY_TOLERANCE = 1.0
REPLAY_SHARE = 0.05
# The sources of one poll are recorded a few seconds apart: a source first recorded this soon after the tracking
# started still covers it (no month kept as tracked for that).
REPLAY_SKEW = timedelta(minutes=5)
# An hourly statistic is read at the end of its hour, but what it counts happened in that hour (a UTC hour): it goes
# to the month(s) of that hour, shared in proportion when a local month starts inside it (a time zone with a
# half-hour or quarter-hour offset: Kolkata, St John's, Adelaide, Tehran, Kathmandu...).
HOUR = timedelta(hours=1)
# What a replay replaces, put back as it was when the history turns out to miss readings.
_TRACKED_FIELDS = ("since", "total", "months", "trip", "_trip_start", "trips", "odometer", "_levels", "_charger")

FUEL = "fuel"
ENERGY = "energy"
SOURCE_AUTO = "auto"
SOURCE_CHARGER = "charger"


def _float(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if number == number and abs(number) != float("inf") else None  # no NaN / inf


def _round(value: float | None, digits: int) -> float | None:
    return None if value is None else round(value, digits)


def _iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


def _time(value: Any) -> datetime | None:
    return dt_util.parse_datetime(str(value)) if value else None


def _retention_cut() -> datetime:
    """Oldest time a trip, a refuel or a charge is kept for: `HISTORY_DAYS` ago."""
    return dt_util.utcnow() - timedelta(days=HISTORY_DAYS)


_DISTANCE_FACTORS: dict[str | None, float] = {"mi": KM_PER_MILE, "m": 0.001}
_ENERGY_FACTORS: dict[str | None, float] = {"Wh": 0.001, "MWh": 1000.0, "kJ": 1 / 3600, "MJ": 1 / 3.6}
# Factor turning each source's unit into km / L / kWh (any other unit is taken as is).
_UNIT_FACTORS: dict[str, dict[str | None, float]] = {
    CONF_ODOMETER: _DISTANCE_FACTORS,
    CONF_FUEL_QUANTITY: {"gal": LITERS_PER_GALLON},
    CONF_BATTERY_ENERGY: _ENERGY_FACTORS,
    CONF_CHARGER_ENERGY: _ENERGY_FACTORS,
}


@dataclass(slots=True)
class Totals:
    """Accumulators: what a trip, a month and the whole tracking period are made of."""

    distance: float = 0.0  # km
    fuel: float = 0.0  # L consumed
    energy: float = 0.0  # kWh consumed
    cost: float | None = None  # None until something was consumed with a known price

    def add_cost(self, amount: float) -> None:
        self.cost = (self.cost or 0.0) + amount

    def minus(self, other: Totals) -> Totals:
        cost = None if self.cost is None else self.cost - (other.cost or 0.0)
        return Totals(self.distance - other.distance, self.fuel - other.fuel, self.energy - other.energy, cost)

    def copy(self) -> Totals:
        return Totals(self.distance, self.fuel, self.energy, self.cost)

    def summary(self, co2: tuple[float, float] | None = None, imperial: bool = False) -> dict[str, Any]:
        """Rounded figures for the card: consumption and cost per km need a meaningful distance.

        `co2` = (kg per litre of fuel, kg per kWh): the CO₂ of what was consumed, in kg, and per km in g.
        `imperial`: miles, US gallons, mpg and mi/kWh; the cost and the CO₂ per mile (same keys).
        """
        enough = self.distance >= MIN_DISTANCE
        kg = None if co2 is None else self.fuel * co2[0] + self.energy * co2[1]
        if imperial:
            miles, gallons = self.distance / KM_PER_MILE, self.fuel / LITERS_PER_GALLON
            return {
                "co2": None if kg is None else round(kg, 1),
                "co2_per_km": round(kg / miles * 1000) if enough and kg is not None else None,
                "distance": round(miles, 1),
                "fuel": round(gallons, 2),
                "energy": round(self.energy, 2),
                "fuel_consumption": round(miles / gallons, 1) if enough and gallons > 0 else None,
                "energy_consumption": round(miles / self.energy, 1) if enough and self.energy > 0 else None,
                "cost": _round(self.cost, 2),
                "cost_per_km": round(self.cost / miles, 3) if enough and self.cost is not None else None,
            }
        return {
            "co2": None if kg is None else round(kg, 1),
            "co2_per_km": round(kg / self.distance * 1000) if enough and kg is not None else None,
            "distance": round(self.distance, 1),
            "fuel": round(self.fuel, 2),
            "energy": round(self.energy, 2),
            "fuel_consumption": round(self.fuel / self.distance * 100, 1) if enough else None,
            "energy_consumption": round(self.energy / self.distance * 100, 1) if enough else None,
            "cost": _round(self.cost, 2),
            "cost_per_km": round(self.cost / self.distance, 3) if enough and self.cost is not None else None,
        }

    @classmethod
    def load(cls, data: dict[str, Any] | None) -> Totals:
        data = data or {}
        return cls(
            distance=_float(data.get("distance")) or 0.0,
            fuel=_float(data.get("fuel")) or 0.0,
            energy=_float(data.get("energy")) or 0.0,
            cost=_float(data.get("cost")),
        )


def _sum(items: Iterable[Totals]) -> Totals:
    out = Totals()
    for item in items:
        out = _plus(out, item)
    return out


def _plus(a: Totals, b: Totals, sign: float = 1.0) -> Totals:
    """`a + b` (or `a - b` with `sign` -1); the cost stays None only when neither has one."""
    cost = None if a.cost is None and b.cost is None else (a.cost or 0.0) + sign * (b.cost or 0.0)
    return Totals(a.distance + sign * b.distance, a.fuel + sign * b.fuel, a.energy + sign * b.energy, cost)


@dataclass(slots=True)
class Trip:
    """A drive: from the first odometer move to the last one before a `trip_gap` pause."""

    start: datetime
    end: datetime | None  # last odometer move; None while driving (stored as the last move)
    totals: Totals

    def summary(
        self, co2: tuple[float, float] | None = None, imperial: bool = False, totals: Totals | None = None
    ) -> dict[str, Any]:
        """`totals`: the figures shown instead of the measured ones (estimated); `estimated` says which."""
        shown = self.totals if totals is None else totals
        return {
            "start": _iso(self.start),
            "end": _iso(self.end),
            **shown.summary(co2, imperial),
            "estimated": totals is not None,
        }

    def dump(self) -> dict[str, Any]:
        return {"start": _iso(self.start), "end": _iso(self.end), **asdict(self.totals)}

    @classmethod
    def load(cls, data: dict[str, Any]) -> Trip | None:
        start = dt_util.parse_datetime(str(data.get("start")))
        if start is None:
            return None
        end = dt_util.parse_datetime(str(data["end"])) if data.get("end") else None
        return cls(start, end, Totals.load(data))


@dataclass(slots=True)
class Refill:
    """A refuel (litres) or a charge (kWh): from the levels (`auto`), the home charger (`charger`) or by hand."""

    time: datetime
    amount: float
    cost: float | None
    price: float | None
    odometer: float | None
    source: str
    start: datetime | None = None  # start of a home charger session

    def summary(self, unit_key: str, imperial: bool = False) -> dict[str, Any]:
        """Rounded for the card; `imperial`: odometer in miles, fuel in US gallons and its price per gallon."""
        volume = LITERS_PER_GALLON if imperial and unit_key == "liters" else 1.0
        distance = KM_PER_MILE if imperial else 1.0
        return {
            "time": self.time.isoformat(),
            "odometer": _round(None if self.odometer is None else self.odometer / distance, 1),
            unit_key: round(self.amount / volume, 2),
            "cost": _round(self.cost, 2),
            "price": _round(None if self.price is None else self.price * volume, 3),
            "source": self.source,
        }

    def dump(self) -> dict[str, Any]:
        return {**asdict(self), "time": self.time.isoformat(), "start": _iso(self.start)}

    @classmethod
    def load(cls, data: dict[str, Any]) -> Refill | None:
        time = dt_util.parse_datetime(str(data.get("time")))
        amount = _float(data.get("amount"))
        if time is None or amount is None:
            return None
        return cls(
            time=time,
            amount=amount,
            cost=_float(data.get("cost")),
            price=_float(data.get("price")),
            odometer=_float(data.get("odometer")),
            source=str(data.get("source") or SOURCE_AUTO),
            start=_time(data.get("start")),
        )


@dataclass(slots=True)
class _Level:
    """Reference level of one kind (fuel L / energy kWh) and its refuel / charge events."""

    ref: float | None = None
    events: list[Refill] = field(default_factory=list)  # newest first
    # Something was consumed since the last automatic event: a new rise is then a new event, not more of the last.
    consumed_since_event: bool = True
    seen: datetime | None = None  # last reading: a rise happened between it and the next one
    # Smallest step the source can show (L / kWh), from the decimals of its readings: 1 for whole litres. None: unknown.
    resolution: float | None = None


@dataclass(slots=True)
class _Charger:
    """Home charger energy counter: last reading and the current (or last) session."""

    last: float | None = None  # kWh
    last_move: datetime | None = None  # last time the counter went up
    session_start: datetime | None = None  # None: no session open
    session_amount: float = 0.0  # kWh delivered by the open session

    def dump(self) -> dict[str, Any]:
        return {
            "last": self.last,
            "last_move": _iso(self.last_move),
            "session_start": _iso(self.session_start),
            "session_amount": self.session_amount,
        }

    @classmethod
    def load(cls, data: dict[str, Any] | None) -> _Charger:
        data = data or {}
        return cls(
            last=_float(data.get("last")),
            last_move=_time(data.get("last_move")),
            session_start=_time(data.get("session_start")),
            session_amount=_float(data.get("session_amount")) or 0.0,
        )


@dataclass(slots=True)
class _Kept:
    """What an import keeps of the tracking: everything before `cut` (start of the month `key`, local time)."""

    cut: datetime
    key: str
    since: datetime
    total: Totals  # the total minus the months from `key` on
    months: dict[str, Totals]
    trips: list[Trip]
    events: dict[str, list[Refill]]  # refuels / charges from the sensors and the charger, by kind

    def keeps(self, when: datetime) -> bool:
        """Whether a trip, refuel or charge starting at `when` is kept as tracked rather than taken from the replay."""
        return when < self.cut


@dataclass(slots=True)
class _History:
    """What the recorder has of the sources over a period, in replay order."""

    rows: list[tuple[datetime, str, State]]
    prices: set[str]
    hourly_until: datetime | None
    initial_prices: dict[str, State]


class ConsumptionTracker:
    """Distance, consumption, cost, trips, months, refuels and charges of one vehicle."""

    def __init__(self, hass: HomeAssistant, entry_id: str, name: str, options: dict[str, Any]) -> None:
        self.hass = hass
        self.entry_id = entry_id
        self.name = name
        self.sensors: dict[str, str] = {
            key: entity_id for key in SENSOR_KEYS if isinstance(entity_id := options.get(key), str) and entity_id
        }
        self.tank_capacity = _positive(options.get(CONF_TANK_CAPACITY))
        self.battery_capacity = _positive(options.get(CONF_BATTERY_CAPACITY))
        self.electricity_price_entity: str | None = options.get(CONF_ELECTRICITY_PRICE_ENTITY) or None
        self.fixed_fuel_price = _positive(options.get(CONF_FUEL_PRICE))
        self.fixed_electricity_price = _positive(options.get(CONF_ELECTRICITY_PRICE))
        self.trip_gap = timedelta(minutes=float(options.get(CONF_TRIP_GAP, DEFAULT_TRIP_GAP)))
        # CO₂ factors: kg per litre of the fuel type, kg per kWh of the grid (option in g/kWh).
        self.fuel_type = str(options.get(CONF_FUEL_TYPE) or DEFAULT_FUEL_TYPE)
        # The first fuel type with a grade the figures were priced with (stored); `petrol` (no grade) until then.
        self._priced_type = self.fuel_type
        # The first recorded price at the last pricing (stored); before it, the first price known stood in.
        self._priced_from: datetime | None = None
        grid = _positive(options.get(CONF_CO2_ELECTRICITY))
        self.co2 = (
            FUEL_CO2.get(self.fuel_type, FUEL_CO2[DEFAULT_FUEL_TYPE]),
            (grid if grid is not None else DEFAULT_CO2_ELECTRICITY) / 1000,
        )
        self.imperial = options.get(CONF_UNITS) == UNITS_IMPERIAL
        self.refuel_threshold = float(options.get(CONF_REFUEL_THRESHOLD, DEFAULT_REFUEL_THRESHOLD))
        self.charge_threshold = float(options.get(CONF_CHARGE_THRESHOLD, DEFAULT_CHARGE_THRESHOLD))
        # Lease mileage allowance (options), None without one: worked out at read time, never stored.
        self.lease = Lease.from_options(options)

        self.tracks_fuel = CONF_FUEL_QUANTITY in self.sensors or CONF_FUEL_LEVEL in self.sensors
        self.tracks_energy = CONF_BATTERY_ENERGY in self.sensors or CONF_BATTERY_LEVEL in self.sensors
        # The sensor picked, or the one of the vehicle's fuel (fuel_price.py); an electric car has none to look for.
        self._picked_price_entity: str | None = options.get(CONF_FUEL_PRICE_ENTITY) or None
        self.fuel_price_entity = self._fuel_sensor()
        self._follow_prices: Callable[[], None] | None = None
        # A level (%) only feeds the tracking without its quantity sensor: next to one, it is shown and nothing more
        # (reading it would apply the quantity's current state, not the one of this reading, wrong in a replay).
        self._shown_only = {
            level
            for level, quantity in ((CONF_FUEL_LEVEL, CONF_FUEL_QUANTITY), (CONF_BATTERY_LEVEL, CONF_BATTERY_ENERGY))
            if level in self.sensors and quantity in self.sensors
        }
        # Only with a battery, and read first: a battery rise is then checked against an up-to-date counter.
        if self.tracks_energy and isinstance(charger := options.get(CONF_CHARGER_ENERGY), str) and charger:
            self.sensors = {CONF_CHARGER_ENERGY: charger, **self.sensors}

        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY.format(entry_id=entry_id))
        self._listeners: list[CALLBACK_TYPE] = []
        # Price entity states while the history is replayed (the prices of then, not of now); None otherwise.
        self._replay_prices: dict[str, State] | None = None
        # Last valid price of each price entity (per L / kWh): stands in while the entity is unknown or unavailable (a
        # best-price sensor with no station for a while, a restart). Stored; while replaying, the replay's own.
        self._known_prices: dict[str, float] = {}
        self._replay_known: dict[str, float] = {}
        # While replaying an hourly statistic: the hour it counts (start, end], shared between the months it spans.
        self._span: tuple[datetime, datetime] | None = None
        # The recorder's history has been read once (at the first start, or after an update adding it).
        # Service reminder ({odometer (km), date, interval (km)}), from vehicle_consumption.log_service. Not part of
        # the statistics: a reset of the statistics keeps it.
        self.service: dict[str, Any] | None = None
        self.history_imported = False
        # Oldest time the recorder's history was read from: nothing older is ever asked for again.
        self.history_from: datetime | None = None
        # Start of the newest trip announced with `EVENT_TRIP_ENDED` (or never to be: closed at load, replayed). Trips
        # closed live after it are announced once final; none of them is reopened after that.
        self._announced: datetime | None = None
        self._reset_data(dt_util.utcnow())
        self._shown_month = self.month_totals()[0]

    def _reset_data(self, now: datetime) -> None:
        self.since = now
        self.total = Totals()
        self.months: dict[str, Totals] = {}
        self.trip: Trip | None = None  # open trip (driving)
        self._trip_start = Totals()  # totals when the open trip started
        self.trips: list[Trip] = []  # finished trips, newest first
        self.odometer: float | None = None
        self._levels = {FUEL: _Level(), ENERGY: _Level()}
        self._charger = _Charger()

    # ── Listeners ───────────────────────────────────────────────────────────

    def async_add_listener(self, update_callback: CALLBACK_TYPE) -> Callable[[], None]:
        self._listeners.append(update_callback)
        return lambda: self._listeners.remove(update_callback)

    def _notify_listeners(self) -> None:
        for update_callback in list(self._listeners):
            update_callback()

    # ── Configuration ───────────────────────────────────────────────────────

    @property
    def kind(self) -> str:
        if self.tracks_fuel and self.tracks_energy:
            return KIND_PLUGIN_HYBRID
        return KIND_ELECTRIC if self.tracks_energy else KIND_FUEL

    @property
    def currency(self) -> str:
        return self.hass.config.currency

    @property
    def fuel_price(self) -> float | None:
        """Current price per litre: the price entity's numeric state wins over the fixed price."""
        return self._price(self.fuel_price_entity, self.fixed_fuel_price, LITERS_PER_GALLON)

    @property
    def electricity_price(self) -> float | None:
        """Current price per kWh: the price entity's numeric state wins over the fixed price."""
        return self._price(self.electricity_price_entity, self.fixed_electricity_price, None)

    def _price(self, entity_id: str | None, fixed: float | None, per_gallon: float | None) -> float | None:
        if entity_id is None:
            return fixed
        if self._replay_prices is not None:
            state, known = self._replay_prices.get(entity_id), self._replay_known
        else:
            state, known = self.hass.states.get(entity_id), self._known_prices
        price = _float(state.state) if state is not None else None
        if price is None or price < 0:
            # Unknown or unavailable for now: the entity's last price, else the fixed one.
            return known.get(entity_id, fixed)
        unit = str(state.attributes.get(ATTR_UNIT_OF_MEASUREMENT) or "")
        # A price per US gallon becomes a price per litre; per MWh, per kWh.
        if per_gallon and unit.endswith("/gal"):
            price /= per_gallon
        elif not per_gallon and unit.endswith("/MWh"):
            price /= 1000
        known[entity_id] = price
        return price

    # ── Readings ────────────────────────────────────────────────────────────

    def _reading(self, key: str, state: State | None = None) -> float | None:
        """Numeric state of a source sensor, in km / L / kWh / %; None when unknown or unavailable."""
        entity_id = self.sensors.get(key)
        if entity_id is None:
            return None
        if state is None:
            state = self.hass.states.get(entity_id)
        if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return None
        value = _float(state.state)
        if value is None:
            return None
        unit = state.attributes.get(ATTR_UNIT_OF_MEASUREMENT)
        # To km, L and kWh: Polestar's odometer can be in metres, Kia's energy left in kJ.
        factor = _UNIT_FACTORS.get(key, {}).get(unit, 1.0)
        return value * factor

    def _fuel_now(self, state: State | None = None, key: str | None = None) -> float | None:
        """Litres in the tank: the quantity sensor, else the level (%) times the tank capacity."""
        if CONF_FUEL_QUANTITY in self.sensors:
            return self._reading(CONF_FUEL_QUANTITY, state if key == CONF_FUEL_QUANTITY else None)
        level = self._reading(CONF_FUEL_LEVEL, state if key == CONF_FUEL_LEVEL else None)
        return level * self.tank_capacity / 100 if level is not None and self.tank_capacity else None

    def _energy_now(self, state: State | None = None, key: str | None = None) -> float | None:
        """kWh in the battery: the energy sensor, else the level (%) times the battery capacity."""
        if CONF_BATTERY_ENERGY in self.sensors:
            return self._reading(CONF_BATTERY_ENERGY, state if key == CONF_BATTERY_ENERGY else None)
        level = self._reading(CONF_BATTERY_LEVEL, state if key == CONF_BATTERY_LEVEL else None)
        return level * self.battery_capacity / 100 if level is not None and self.battery_capacity else None

    @property
    def odometer_unit(self) -> str | None:
        """Unit of the odometer sensor (km, mi, m): the unit of an odometer reading entered by hand."""
        entity_id = self.sensors.get(CONF_ODOMETER)
        state = self.hass.states.get(entity_id) if entity_id else None
        unit = state.attributes.get(ATTR_UNIT_OF_MEASUREMENT) if state is not None else None
        return str(unit) if unit else None

    @property
    def fuel_quantity(self) -> float | None:
        return self._fuel_now()

    @property
    def fuel_level(self) -> float | None:
        # The same sensor picked as quantity and level (allowed before 0.2.2) is a quantity.
        same = self.sensors.get(CONF_FUEL_LEVEL) == self.sensors.get(CONF_FUEL_QUANTITY)
        if not same and (level := self._reading(CONF_FUEL_LEVEL)) is not None:
            return level
        quantity = self._reading(CONF_FUEL_QUANTITY)
        return quantity / self.tank_capacity * 100 if quantity is not None and self.tank_capacity else None

    @property
    def battery_energy(self) -> float | None:
        return self._energy_now()

    @property
    def battery_level(self) -> float | None:
        same = self.sensors.get(CONF_BATTERY_LEVEL) == self.sensors.get(CONF_BATTERY_ENERGY)
        if not same and (level := self._reading(CONF_BATTERY_LEVEL)) is not None:
            return level
        energy = self._reading(CONF_BATTERY_ENERGY)
        return energy / self.battery_capacity * 100 if energy is not None and self.battery_capacity else None

    # ── Tracking ────────────────────────────────────────────────────────────

    def _months_of(self, now: datetime) -> list[tuple[Totals, float]]:
        """The month a reading at `now` counts in (share 1); for an hourly statistic, the months of its hour."""
        if self._span is None:
            return [(self._month(dt_util.as_local(now).strftime("%Y-%m")), 1.0)]
        start, end = self._span
        out: list[tuple[Totals, float]] = []
        at = start
        while at < end:
            # (at, stop]: the instant just after `at` gives the month (a span starting at a month start is in it).
            local = dt_util.as_local(at + timedelta(microseconds=1))
            stop = min(end, _next_month_start(local))
            out.append((self._month(local.strftime("%Y-%m")), (stop - at) / (end - start)))
            at = stop
        return out

    def _month(self, key: str) -> Totals:
        if key not in self.months:
            self.months[key] = Totals()
            # Oldest months go first; keys sort chronologically.
            for old in sorted(self.months)[:-MAX_MONTHS]:
                del self.months[old]
        return self.months[key]

    def _process_odometer(self, value: float, now: datetime) -> bool:
        if self.odometer is None:
            self.odometer = value
            return True
        delta = value - self.odometer
        if abs(delta) > MAX_ODOMETER_JUMP:
            # Sensor reset, unit change or another car: start again from here without counting it.
            _LOGGER.debug("%s: odometer jump of %.0f km ignored", self.name, delta)
            self.odometer = value
            return True
        if delta <= 0:
            # Still, or a small step back (rounding, mile conversion): keep the highest reading.
            return False
        if self.trip is None:
            last = self.trips[0] if self.trips else None
            # An announced trip is final (live tracking only: a replay rebuilds the trips without announcing them).
            final = self._replay_prices is None and self._is_announced(last)
            if last is not None and not final and self._drove_through(last, delta, now):
                # Same drive, reported late: the stop between the two readings was shorter than `trip_gap`.
                self.trips.pop(0)
                self._trip_start = self.total.minus(last.totals)
                self.trip = Trip(start=last.start, end=None, totals=Totals())
            else:
                self._trip_start = self.total.copy()
                self.trip = Trip(start=now, end=None, totals=Totals())
        self.trip.end = now  # last move, while driving
        self.odometer = value
        self.total.distance += delta
        for month, share in self._months_of(now):
            month.distance += delta * share
        return True

    def _drove_through(self, last: Trip, delta: float, now: datetime) -> bool:
        """Whether `delta` km reported at `now` continue `last`, closed while the car was still driving.

        An odometer polled every hour (Renault, MyPeugeot…) closes a trip between two readings of the same drive.
        Driving `delta` km took at least `delta / MAX_SPEED` hours of the time since the trip's last move: when what is
        left could not hold a `trip_gap` stop, the car never stopped that long and the trip goes on.
        """
        end = last.end or last.start
        stopped = now - end - timedelta(hours=delta / MAX_SPEED)
        return stopped < self.trip_gap

    def _process_level(self, kind: str, value: float, now: datetime) -> bool:
        level = self._levels[kind]
        rise_start = level.seen or now
        level.seen = now
        if level.ref is None:
            level.ref = value
            return True
        if value < level.ref:
            consumed = level.ref - value
            level.ref = value
            level.consumed_since_event = True
            price = self.fuel_price if kind == FUEL else self.electricity_price
            for totals, share in [(self.total, 1.0), *self._months_of(now)]:
                setattr(totals, kind, getattr(totals, kind) + consumed * share)
                if price is not None:
                    totals.add_cost(consumed * share * price)
            return True
        threshold = self.refuel_threshold if kind == FUEL else self.charge_threshold
        if value - level.ref < threshold:
            return False  # noise: the reference stays
        amount = value - level.ref
        level.ref = value
        if kind == ENERGY and self._charger_moved_since(rise_start - CHARGER_OVERLAP):
            # Charged at home: the charger's session has it (losses included), not counted twice.
            level.consumed_since_event = True
            return True
        price = self.fuel_price if kind == FUEL else self.electricity_price
        last = next((e for e in level.events if e.source == SOURCE_AUTO), None)
        if (
            last is not None
            and not level.consumed_since_event
            and level.events[0] is last
            and now - last.time <= MERGE_WINDOW
        ):
            # The same refuel / charge reported in several steps.
            last.amount += amount
            last.time = now
            last.price = price
            last.cost = None if price is None else last.amount * price
        else:
            level.events.insert(
                0,
                Refill(
                    time=now,
                    amount=amount,
                    cost=None if price is None else amount * price,
                    price=price,
                    odometer=self.odometer,
                    source=SOURCE_AUTO,
                ),
            )
            self._prune()
        level.consumed_since_event = False
        return True

    def _charger_moved_since(self, since: datetime) -> bool:
        moved = self._charger.last_move
        return CONF_CHARGER_ENERGY in self.sensors and moved is not None and moved >= since

    def _process_charger(self, value: float, now: datetime) -> bool:
        """A home charger counter reading: the counter going up is a home charge session."""
        charger = self._charger
        if charger.last is None:
            charger.last = value
            return True
        if value == charger.last:
            return False
        if value < charger.last:
            # A session counter back to 0: a new session, counted from 0.
            delta = value
            charger.session_start = None
        else:
            delta = value - charger.last
            self._close_charger_session(now)
        charger.last = value
        if delta <= 0 or delta > MAX_CHARGER_STEP:
            return True  # back to 0, or a glitch / replaced meter: the reading becomes the reference, nothing counted
        if charger.session_start is None:
            charger.session_start = now
            charger.session_amount = 0.0
        charger.session_amount += delta
        charger.last_move = now
        events = self._levels[ENERGY].events
        # Battery rises of this session already recorded (the car reported before the charger): the session has them.
        events[:] = [e for e in events if e.source != SOURCE_AUTO or e.time < charger.session_start - CHARGER_OVERLAP]
        amount = charger.session_amount
        if amount < self.charge_threshold:
            return True  # not a charge yet, as for a battery rise under the threshold
        price = self.electricity_price
        cost = None if price is None else amount * price
        session = next((e for e in events if e.source == SOURCE_CHARGER and e.start == charger.session_start), None)
        if session is None:
            events.append(Refill(now, amount, cost, price, self.odometer, SOURCE_CHARGER, charger.session_start))
        else:
            session.time, session.amount, session.cost, session.price = now, amount, cost, price
        events.sort(key=lambda e: e.time, reverse=True)
        self._prune()
        return True

    def _close_charger_session(self, now: datetime) -> bool:
        """End the open home charge session once the counter has not moved for `CHARGER_SESSION_GAP`."""
        charger = self._charger
        if charger.session_start is None or (charger.last_move and now - charger.last_move < CHARGER_SESSION_GAP):
            return False
        charger.session_start = None
        charger.session_amount = 0.0
        return True

    def _process(self, key: str, state: State | None, now: datetime) -> bool:
        """Apply one sensor reading; True when something changed."""
        if key == CONF_CHARGER_ENERGY:
            value = self._reading(key, state)
            return value is not None and self._process_charger(value, now)
        if key == CONF_ODOMETER:
            value = self._reading(key, state)
            return value is not None and self._process_odometer(value, now)
        if key in self._shown_only:
            return False
        kind = FUEL if key in (CONF_FUEL_QUANTITY, CONF_FUEL_LEVEL) else ENERGY
        value = self._fuel_now(state, key) if kind == FUEL else self._energy_now(state, key)
        if value is None:
            return False
        self._learn_resolution(kind, key, state, value)
        return self._process_level(kind, value, now)

    def _learn_resolution(self, kind: str, key: str, state: State | None, value: float) -> None:
        """The smallest step seen of a level source: one unit of its last decimal, in L / kWh (whole litres: 1)."""
        if state is None and (entity_id := self.sensors.get(key)):
            state = self.hass.states.get(entity_id)
        raw = _float(state.state) if state is not None else None
        if not raw:
            return
        text = str(state.state).strip().lower()
        decimals = 6 if "e" in text else min(6, len(text.partition(".")[2].rstrip("0")))
        step = abs(10**-decimals * value / raw)
        level = self._levels[kind]
        if level.resolution is None or step < level.resolution:
            level.resolution = step

    def _end_trip_if_stopped(self, now: datetime) -> bool:
        """Close the open trip once the odometer has not moved for `trip_gap`."""
        if self.trip is None or self.trip.end is None or now - self.trip.end < self.trip_gap:
            return False
        trip = self.trip
        trip.totals = self.total.minus(self._trip_start)
        self.trip = None
        if trip.totals.distance > 0:
            self.trips.insert(0, trip)
            self._prune()
        return True

    def _is_announced(self, trip: Trip | None) -> bool:
        return trip is not None and self._announced is not None and trip.start <= self._announced

    def _mark_announced(self, until: datetime) -> None:
        """Never announce the trips starting before `until` (closed at load, replayed by an import or a backfill)."""
        starts = [t.start for t in self.trips if t.start < until]
        if starts:
            self._announced = max(self._announced or starts[0], *starts)

    def _announce_trips(self, now: datetime) -> bool:
        """Fire `EVENT_TRIP_ENDED` for every closed trip that is final now, oldest first; True when one was.

        The newest closed trip can still be reopened by a late odometer reading (`_drove_through`) while no other trip
        has started: it is final once `max(trip_gap, TRIP_REOPEN_WINDOW)` has passed since its last move.
        """
        pending = [t for t in self.trips if not self._is_announced(t)]
        if pending and pending[0] is self.trips[0] and self.trip is None:
            last = pending[0]
            if now - (last.end or last.start) < max(self.trip_gap, TRIP_REOPEN_WINDOW):
                pending.pop(0)
        for trip in reversed(pending):
            self._fire_trip_ended(trip)
            self._announced = trip.start
        return bool(pending)

    def _fire_trip_ended(self, trip: Trip) -> None:
        """Tell automations a trip just closed (live tracking only: never at load, in a replay or a backfill)."""
        end = trip.end or trip.start
        entry = self.hass.config_entries.async_get_entry(self.entry_id)
        self.hass.bus.async_fire(
            EVENT_TRIP_ENDED,
            {
                "entry_id": self.entry_id,
                "device_id": entry.data.get(CONF_DEVICE_ID) if entry else None,
                "vehicle": self.name,
                **self._trip_summary(trip, self.imperial),
                "units": self.units,
                "duration": round((end - trip.start).total_seconds() / 60),
            },
        )

    def _prune(self) -> None:
        """Drop the trips, refuels and charges older than `HISTORY_DAYS` (lists newest first)."""
        cut = _retention_cut()
        self.trips[:] = [t for t in self.trips if (t.end or t.start) >= cut][:MAX_STORED]
        for level in self._levels.values():
            level.events[:] = [e for e in level.events if e.time >= cut][:MAX_STORED]

    def _changed(self) -> None:
        self._store.async_delay_save(self._dump, SAVE_DELAY)
        self._notify_listeners()

    @callback
    def async_listen(self) -> CALLBACK_TYPE:
        """Follow the source sensors and the price entities; close trips once the car has stopped."""
        by_entity: dict[str, list[str]] = {}
        for key, entity_id in self.sensors.items():
            by_entity.setdefault(entity_id, []).append(key)

        @callback
        def changed(event: Event[EventStateChangedData]) -> None:
            entity_id = event.data["entity_id"]
            now = dt_util.utcnow()
            updated = False
            keys = by_entity.get(entity_id, ())
            for key in keys:
                updated |= self._process(key, event.data["new_state"], now)
            if updated:
                self._changed()
            else:
                # Nothing counted, but the readings and prices shown follow (a sensor back after a restart, a price:
                # read by the entities, its last valid value is kept for when it turns unknown).
                self._notify_listeners()

        @callback
        def tick(now: datetime) -> None:
            month = self._shown_month
            self._shown_month = self.month_totals()[0]
            ended = self._end_trip_if_stopped(now)
            ended |= self._announce_trips(now)
            if self._close_charger_session(now) or ended:
                self._changed()
            elif month != self._shown_month:
                # A new month starts at zero even when the car stays parked.
                self._notify_listeners()

        unsub_tick = async_track_time_interval(self.hass, tick, timedelta(minutes=1))
        unsub_states: CALLBACK_TYPE | None = None

        @callback
        def follow() -> None:
            nonlocal unsub_states
            if unsub_states is not None:
                unsub_states()
            prices = {e for e in (self.fuel_price_entity, self.electricity_price_entity) if e}
            unsub_states = async_track_state_change_event(self.hass, sorted(set(by_entity) | prices), changed)

        follow()
        self._follow_prices = follow

        @callback
        def unsubscribe() -> None:
            self._follow_prices = None
            unsub_tick()
            if unsub_states is not None:
                unsub_states()

        return unsubscribe

    # ── Manual events and reset ─────────────────────────────────────────────

    @callback
    def async_add_event(
        self,
        kind: str,
        amount: float,
        cost: float | None = None,
        price: float | None = None,
        odometer: float | None = None,
    ) -> None:
        """Log a refuel (kind `fuel`, litres) or a charge (`energy`, kWh) by hand.

        Shown in the lists only: the consumption keeps coming from the sensors. The total cost and the price
        complete each other; without either, the current price of the integration is used.
        """
        if cost is None and price is None:
            price = self.fuel_price if kind == FUEL else self.electricity_price
        if cost is None and price is not None:
            cost = amount * price
        elif price is None and cost is not None and amount > 0:
            price = cost / amount
        if odometer is not None:
            # Read like the odometer sensor: in its unit (miles for a car reporting miles), tracked in km.
            odometer *= _UNIT_FACTORS[CONF_ODOMETER].get(self.odometer_unit, 1.0)
        events = self._levels[kind].events
        events.append(
            Refill(
                time=dt_util.utcnow(),
                amount=amount,
                cost=cost,
                price=price,
                odometer=odometer if odometer is not None else self.odometer,
                source="manual",
            )
        )
        events.sort(key=lambda e: e.time, reverse=True)
        self._prune()
        self._changed()

    @callback
    def async_reset(self) -> None:
        """Forget everything; the current readings become the new references."""
        now = dt_util.utcnow()
        self._reset_data(now)
        self._read_current(now)
        self._changed()

    def _read_current(self, now: datetime) -> bool:
        """Apply the current state of every source sensor (start-up: catches what changed while stopped)."""
        updated = False
        for key in self.sensors:
            updated |= self._process(key, None, now)
        return updated

    # ── History ─────────────────────────────────────────────────────────────

    async def async_import_history(self, days: float = DEFAULT_HISTORY_DAYS) -> bool:
        """Rebuild trips, months, refuels and charges from what the recorder kept of the source sensors.

        The last `days` are replayed in order, as if the integration had been there: the odometer makes the trips,
        the levels the consumption, refuels and charges, at the prices of then when a price sensor is used (the price
        when the window starts, else the first one known in it, else the current one). The recorded states are kept
        10 days by default; before them, the hourly long-term statistics of the sensors (kept for good, for sensors
        with a state class) stand in, one reading an hour. Manual refuels and charges are kept. False when the
        recorder is not there.
        """
        if "recorder" not in self.hass.config.components:
            return False
        now = dt_util.utcnow()
        start = now - timedelta(days=days)
        history = await self._async_history(start, None)
        self._replay(
            history.rows,
            history.prices,
            dt_util.utcnow(),
            hourly_until=history.hourly_until,
            initial_prices=history.initial_prices,
        )
        self._mark_announced(dt_util.utcnow())
        self.history_from = min(start, self.history_from or start)
        self._changed()
        return True

    def _fuel_sensor(self) -> str | None:
        if not self.tracks_fuel:
            return self._picked_price_entity
        return async_fuel_price_entity(
            self.hass, self._picked_price_entity, self.fuel_type, self.fixed_fuel_price is not None
        )

    @callback
    def async_choose_fuel_price(self) -> None:
        """Choose the price sensor again once Home Assistant has started: every station then says what it sells."""
        if (entity_id := self._fuel_sensor()) == self.fuel_price_entity:
            return
        self.fuel_price_entity = entity_id
        if self._follow_prices is not None:
            self._follow_prices()
        self._notify_listeners()

    async def async_backfill_history(self) -> bool:
        """Count the days of the last `HISTORY_DAYS` the tracking does not cover yet, from the recorder's history.

        Only what came before the tracking started (`since`) is replayed: the figures tracked since are kept as they
        are and the replayed ones added before them (months, total, trips, refuels and charges). Each period is read
        once (`history_from`): the recorder never gains readings older than what it was asked for. True when
        something was added.
        """
        if "recorder" not in self.hass.config.components:
            return False
        start = _retention_cut()
        end = min(self.since, self.history_from or self.since)
        if end - start < HOUR:
            return False
        history = await self._async_history(start, end)
        added = self._backfill(history.rows, history.prices, end, history.hourly_until, history.initial_prices)
        self._mark_announced(end)
        self.history_from = min(start, self.history_from or start)
        self._changed()
        _LOGGER.debug("%s: history before %s %s", self.name, end, "added" if added else "not available")
        return added

    async def async_reprice_fuel(self) -> bool:
        """Give the past refuels the price of the vehicle's fuel on their date, once it can be told.

        - When a fuel type is first chosen over plain `petrol`: until then the price was the one of the sensor picked,
          whatever its fuel. A later change is another fuel in the tank from now on: the past stays.
        - When the price history goes further back than before (past prices imported by Carburants France): the refuels
          before its former start had the first price known.
        What is older than the history, and what was logged by hand, stays.
        """
        entity_id = self.fuel_price_entity
        if (
            entity_id is None
            or "recorder" not in self.hass.config.components
            or not async_knows_fuel(self.hass, entity_id)
            # Tried again at the next start or reload
            or not async_is_settled(self.hass, entity_id, self.fuel_type)
        ):
            return False
        chosen = self._priced_type == DEFAULT_FUEL_TYPE != self.fuel_type
        everything = chosen and entity_id != self._picked_price_entity
        # Another fuel from now on: the prices it had before are not the ones of the past refuels.
        changed = not chosen and self._priced_type != self.fuel_type
        former = None if everything else self._priced_from
        cut = _retention_cut()
        if former is not None and (changed or former <= cut):
            prices = PriceHistory([])
        else:
            # Only what may be new is read: a year of hourly prices at the first pricing, then what is before its start.
            prices = await async_price_history(self.hass, entity_id, cut, former)
        until = dt_util.utcnow() if everything else former
        updated = until is not None and prices.start is not None and self._reprice(prices, until)
        start = prices.start or former or dt_util.utcnow()
        if (self._priced_type, self._priced_from) != (self.fuel_type, start):
            self._priced_type, self._priced_from = self.fuel_type, start
            self._changed()
        return updated

    def _reprice(self, prices: PriceHistory, until: datetime) -> bool:
        """The refuels before `until` at their date's price; the trips, months and total too, for a fuel only car.

        The cost of a plug-in hybrid mixes fuel and electricity, which cannot be told apart afterwards: it stays.
        """
        updated = False
        for refuel in self._levels[FUEL].events:
            if refuel.source == SOURCE_AUTO and refuel.time < until and (price := prices.at(refuel.time)) is not None:
                refuel.price, refuel.cost = price, refuel.amount * price
                updated = True
        if self.tracks_energy:
            return updated
        priced: set[str] = set()
        by_month: dict[str, list[Totals]] = {}
        for trip in self.trips:
            if not trip.totals.fuel:
                continue
            key = dt_util.as_local(trip.start).strftime("%Y-%m")
            by_month.setdefault(key, []).append(trip.totals)
            if trip.start < until and (price := prices.at(trip.start)) is not None:
                trip.totals.cost = trip.totals.fuel * price
                priced.add(key)
        for key in priced:
            if (month := self.months.get(key)) is None:
                continue
            # All the fuel of the month at the average price of its trips.
            trips = [totals for totals in by_month[key] if totals.cost is not None]
            cost = month.fuel * sum(t.cost or 0.0 for t in trips) / sum(t.fuel for t in trips)
            change, month.cost = cost - (month.cost or 0.0), cost
            self.total.add_cost(change)
            # The open trip's cost is the total minus its start: it stays as counted.
            if self.trip is not None:
                self._trip_start.add_cost(change)
        return updated or bool(priced)

    async def _async_history(self, start: datetime, end: datetime | None) -> _History:
        """The recorded states of the sources and prices in [start, end) (end None: now), hourly statistics before."""
        from homeassistant.components.recorder import get_instance, history, statistics  # noqa: PLC0415

        recorder = get_instance(self.hass)
        prices = {e for e in (self.fuel_price_entity, self.electricity_price_entity) if e}
        entity_ids = sorted(set(self.sensors.values()) | prices)
        until = end or dt_util.utcnow()
        states = await recorder.async_add_executor_job(
            partial(
                history.get_significant_states,
                self.hass,
                start,
                end,
                entity_ids,
                include_start_time_state=False,
                significant_changes_only=False,
                no_attributes=False,
            )
        )
        start_prices: dict[str, list[State]] = {}
        if prices:
            # A price that did not change in the window has no state in it: ask for the one it had at the start.
            start_prices = await recorder.async_add_executor_job(
                partial(
                    history.get_significant_states,
                    self.hass,
                    start,
                    end,
                    sorted(prices),
                    include_start_time_state=True,
                    significant_changes_only=False,
                    no_attributes=False,
                )
            )
        timeline = [
            (state.last_updated, entity_id, state)
            for entity_id, rows in states.items()
            for state in rows
            if state.last_updated < until
        ]
        # Where the recorded states of the source sensors begin: the statistics cover the time before.
        sources = set(self.sensors.values())
        first = min(
            (when for when, entity_id, state in timeline if entity_id in sources and _valid(state)),
            default=until,
        )
        hourly: list[tuple[datetime, str, State]] = []
        if first - start > timedelta(hours=1):
            rows = await recorder.async_add_executor_job(
                statistics.statistics_during_period,
                self.hass,
                start,
                first,
                set(entity_ids),
                "hour",
                None,
                {"state", "mean"},
            )
            hourly = self._statistic_states(rows, states, first)
        # At the same time, the odometer first: the fuel or energy used in that step belongs to the trip it starts.
        odometer = self.sensors.get(CONF_ODOMETER)
        order = lambda row: (row[0], row[1] != odometer, row[1])  # noqa: E731
        hourly.sort(key=order)
        timeline.sort(key=order)
        # The price of then before the first change replayed: at the start, else the first known, else the current.
        initial_prices: dict[str, State] = {}
        for entity_id in prices:
            known = [
                *(start_prices.get(entity_id) or ()),
                *(state for _, e, state in hourly if e == entity_id),
                *(states.get(entity_id) or ()),
            ]
            if first_price := min(known, key=lambda state: state.last_updated, default=None):
                initial_prices[entity_id] = first_price
            elif current := self.hass.states.get(entity_id):
                initial_prices[entity_id] = current
        _LOGGER.debug("%s: %d hourly statistics and %d recorded states read", self.name, len(hourly), len(timeline))
        return _History(
            rows=[*hourly, *timeline],
            prices=prices,
            hourly_until=hourly[-1][0] if hourly else None,
            initial_prices=initial_prices,
        )

    def _statistic_states(
        self, rows: dict[str, list[Any]], recorded: dict[str, list[State]], before: datetime
    ) -> list[tuple[datetime, str, State]]:
        """The hourly statistics as readings at the end of each hour, with the sensor's unit, before `before`.

        Sensors with a sum (total or total-increasing state class, as an odometer or a tank) keep their state in the
        statistics; measurement sensors (a level in %, a price) only their mean over the hour, which stands in.
        The hours only start once the odometer and every fuel or battery sensor have a reading: an hour with a
        distance but no level would count trips with nothing used (0 L/100 km). Without statistics for one of them,
        there is no hourly reading at all.
        """
        out: list[tuple[datetime, str, State]] = []
        firsts: dict[str, datetime] = {}
        for entity_id, stats in rows.items():
            # The statistics are in the sensor's unit: take it from a recorded or the current state.
            sample = next(iter(recorded.get(entity_id) or ()), None) or self.hass.states.get(entity_id)
            attributes = dict(sample.attributes) if sample else {}
            for row in stats:
                begin = row.get("start")
                value = row.get("state")
                if value is None:
                    value = row.get("mean")
                if begin is None or value is None:
                    continue
                when = (
                    dt_util.utc_from_timestamp(begin) if isinstance(begin, int | float) else dt_util.as_utc(begin)
                ) + timedelta(hours=1)
                if when < before:
                    state = State(entity_id, str(value), attributes, last_changed=when, last_updated=when)
                    out.append((when, entity_id, state))
                    firsts[entity_id] = min(when, firsts.get(entity_id, when))
        # The charger counter is optional: home charges are also seen from the battery. A level next to its quantity
        # is not replayed: no statistics for it is no reason to skip the hours.
        needed = {e for key, e in self.sensors.items() if key != CONF_CHARGER_ENERGY and key not in self._shown_only}
        if not needed <= firsts.keys():
            return []
        begin = max(firsts[e] for e in needed)
        return [row for row in out if row[0] >= begin]

    @callback
    def _replay(
        self,
        timeline: Iterable[tuple[datetime, str, State]],
        prices: set[str],
        now: datetime,
        hourly_until: datetime | None = None,
        initial_prices: dict[str, State] | None = None,
    ) -> None:
        """Start over from the first recorded state and apply every one, then the current states (counted at the
        first import only: with figures tracked, the tracking already counted what changed since the last recorded
        reading).

        Up to `hourly_until` the readings are hourly statistics: a trip then only ends after an hour without the
        odometer moving (a trip over two hours is one trip, not two).
        """
        rows = list(timeline)
        by_entity: dict[str, list[str]] = {}
        for key, entity_id in self.sensors.items():
            by_entity.setdefault(entity_id, []).append(key)
        coverage = self._coverage(rows)
        if coverage is None:
            # A source sensor without a reading in the history (excluded from the recorder, only unavailable, new or
            # changed) or recorded no longer (its current reading is not the last recorded one): the replay would
            # be partial, what was tracked stays.
            self.history_imported = True
            self._changed()
            return
        first, covered = coverage
        # The first recorded state of a source after its hourly statistics counts what happened since its last hour:
        # until then, the readings are not exact to the minute.
        inexact_until = hourly_until
        if hourly_until is not None:
            for entity_id in by_entity:
                inexact_until = max(
                    inexact_until,
                    next((w for w, e, s in rows if e == entity_id and w > hourly_until and _valid(s)), hourly_until),
                )
        # A source recorded only after the tracking started (even when another one was recorded from before it): the
        # replay only stands in from the first month where every source has readings from its first day, the months
        # before it (and their trips, refuels and charges) are kept as tracked. Every source recorded from before the
        # tracking: it replaces everything. Either way, never where it has less than tracked (below).
        kept = self._kept_before(covered, inexact_until) if covered > self.since + REPLAY_SKEW else None
        tracked = self._snapshot()
        nothing_tracked = self._nothing_tracked()
        manual = {kind: [e for e in level.events if e.source == "manual"] for kind, level in self._levels.items()}
        self._reset_data(first)
        self._apply_rows(rows, prices, hourly_until, initial_prices)
        self._end_trip_if_stopped(now)
        self._close_charger_session(now)
        if nothing_tracked:
            self._read_current(now)  # what changed since the last recorded reading, counted now (the first import)
        else:
            self._rebase(now)
        if kept is not None:
            self._merge_kept(kept)
        if short := self._short_of(tracked, kept):
            # Less than tracked somewhere: the history misses readings (a gap in the recorder). Never replaced.
            _LOGGER.warning(
                "%s: the recorded history has less %s than tracked, the tracked figures are kept", self.name, short
            )
            self._restore(tracked)
            self.history_imported = True
            self._changed()
            return
        for kind, events in manual.items():
            level_events = self._levels[kind].events
            level_events.extend(events)
            level_events.sort(key=lambda e: e.time, reverse=True)
        self._prune()
        self.history_imported = True
        self._changed()

    def _apply_rows(
        self,
        rows: list[tuple[datetime, str, State]],
        prices: set[str],
        hourly_until: datetime | None,
        initial_prices: dict[str, State] | None,
    ) -> None:
        """Process the readings in order, as the live tracking would have, at the prices recorded then."""
        by_entity: dict[str, list[str]] = {}
        for key, entity_id in self.sensors.items():
            by_entity.setdefault(entity_id, []).append(key)
        self._replay_prices = dict(initial_prices or {})
        self._replay_known = {}
        trip_gap = self.trip_gap
        last_hour: dict[str, datetime] = {}  # per source, the end of its last hourly statistic replayed
        try:
            for when, entity_id, state in rows:
                hourly = hourly_until is not None and when <= hourly_until
                self.trip_gap = max(trip_gap, HOURLY_TRIP_GAP) if hourly else trip_gap
                if hourly:
                    self._span = (when - HOUR, when)
                    if entity_id in by_entity:
                        last_hour[entity_id] = when
                elif entity_id in last_hour and _valid(state):
                    # The first recorded state after the hours: what it counts happened since the last hour, but a
                    # source with no recorded state while the car was parked (an odometer reported at the end of a
                    # trip) can come days later: only the hour before it is shared, never the days since that hour.
                    since_hour = last_hour.pop(entity_id)
                    self._span = (max(since_hour, when - HOUR), when) if when > since_hour else None
                else:
                    self._span = None
                # What the 1-minute tick would have done between two readings.
                self._end_trip_if_stopped(when)
                self._close_charger_session(when)
                if entity_id in prices:
                    self._replay_prices[entity_id] = state
                for key in by_entity.get(entity_id, ()):
                    self._process(key, state, when)
        finally:
            self._replay_prices = None
            self.trip_gap = trip_gap
            self._span = None

    @callback
    def _backfill(
        self,
        rows: list[tuple[datetime, str, State]],
        prices: set[str],
        end: datetime,
        hourly_until: datetime | None = None,
        initial_prices: dict[str, State] | None = None,
    ) -> bool:
        """Add what the readings before `end` (where the tracking starts) count, before the tracked figures.

        The tracked figures stay exactly as they are; the replayed ones (from the first reading of every source to
        `end`) are added to the total and their months, their trips, refuels and charges listed before the tracked
        ones. A trip still open at `end` is closed there: the tracking starts a trip of its own. False (nothing
        changes) when a counting source has no reading before `end`.
        """
        rows = [row for row in rows if row[0] < end]
        keys: dict[str, list[str]] = {}
        for key in self._needed():
            keys.setdefault(self.sensors[key], []).append(key)
        firsts: dict[str, datetime] = {}
        for when, entity_id, state in rows:
            for key in keys.get(entity_id, ()):
                if key not in firsts and self._reading(key, state) is not None:
                    firsts[key] = when
        if not keys or len(firsts) < sum(len(k) for k in keys.values()):
            return False
        tracked = self._snapshot()
        self._reset_data(min(firsts.values()))
        try:
            self._apply_rows(rows, prices, hourly_until, initial_prices)
            self._end_trip_if_stopped(end)
            if self.trip is not None and self.trip.end is not None:
                self._end_trip_if_stopped(self.trip.end + self.trip_gap)
            first, total, months, trips = self.since, self.total, self.months, self.trips
            events = {kind: [e for e in level.events if e.time < end] for kind, level in self._levels.items()}
        finally:
            self._restore(tracked)
        if not (trips or any(events.values()) or any((total.distance, total.fuel, total.energy))):
            return False
        self.since = min(first, self.since)
        self.total = _plus(self.total, total)
        # The open trip's figures are the total minus its start: both move by what is added.
        self._trip_start = _plus(self._trip_start, total)
        for key, month in months.items():
            self.months[key] = _plus(self.months.get(key, Totals()), month)
        for old in sorted(self.months)[:-MAX_MONTHS]:
            del self.months[old]
        self.trips = sorted([*self.trips, *trips], key=lambda t: t.start, reverse=True)
        for kind, level in self._levels.items():
            level.events = sorted([*level.events, *events[kind]], key=lambda e: e.time, reverse=True)
        self._prune()
        return True

    def _needed(self) -> list[str]:
        """The sources the figures are made of: the odometer and every fuel or battery sensor that is replayed."""
        return [key for key in self.sensors if key != CONF_CHARGER_ENERGY and key not in self._shown_only]

    def _coverage(self, rows: list[tuple[datetime, str, State]]) -> tuple[datetime, datetime] | None:
        """When the readings of the replayed sources start: the first one of any, and the time all have one.

        None (nothing to replay) when a source has no valid reading, or when its current reading differs from its
        last recorded one (the recorder stopped recording it: what was tracked after would be missing).
        """
        needed = self._needed()
        keys: dict[str, list[str]] = {}
        for key in needed:
            keys.setdefault(self.sensors[key], []).append(key)
        firsts: dict[str, datetime] = {}
        lasts: dict[str, tuple[datetime, float]] = {}
        for when, entity_id, state in rows:
            for key in keys.get(entity_id, ()):
                if (value := self._reading(key, state)) is None:
                    continue
                firsts[key] = min(when, firsts.get(key, when))
                if key not in lasts or when >= lasts[key][0]:
                    lasts[key] = (when, value)
        nothing_tracked = self._nothing_tracked()
        if missing := [self.sensors[key] for key in needed if key not in firsts]:
            _LOGGER.debug("%s: no recorded reading of %s, nothing replayed", self.name, ", ".join(missing))
            return None
        for key in needed:
            current = self._reading(key)
            # Nothing tracked yet (the first import): nothing to lose, the current reading is applied after the replay.
            if not nothing_tracked and current is not None and abs(current - lasts[key][1]) > REPLAY_TOLERANCE:
                _LOGGER.warning(
                    "%s: %s is %s but was last recorded at %s, the tracked figures are kept",
                    self.name,
                    self.sensors[key],
                    current,
                    lasts[key][1],
                )
                return None
        return min(firsts.values()), max(firsts.values())

    def _nothing_tracked(self) -> bool:
        return not (
            self.trips
            or self.trip
            or any(level.events for level in self._levels.values())
            or any((self.total.distance, self.total.fuel, self.total.energy))
        )

    def _rebase(self, now: datetime) -> None:
        """Take the current readings of the counting sources as references, without counting what changed since their
        last recorded reading: the tracking counted it when it happened (possibly in a month it keeps), the replay
        cannot tell when (a source no longer recorded, within the tolerance of `_coverage`)."""
        for key in self.sensors:
            if key not in self._needed():
                self._process(key, None, now)
            elif key == CONF_ODOMETER:
                if (value := self._reading(key)) is not None:
                    self.odometer = value
            else:
                kind = FUEL if key in (CONF_FUEL_QUANTITY, CONF_FUEL_LEVEL) else ENERGY
                value = self._fuel_now() if kind == FUEL else self._energy_now()
                if value is not None:
                    self._levels[kind].ref = value
                    self._levels[kind].seen = now

    def _snapshot(self) -> dict[str, Any]:
        return {name: deepcopy(getattr(self, name)) for name in _TRACKED_FIELDS}

    def _restore(self, snapshot: dict[str, Any]) -> None:
        for name, value in snapshot.items():
            setattr(self, name, value)

    def _short_of(self, tracked: dict[str, Any], kept: _Kept | None) -> str | None:
        """What the replay counts less of than the tracking did (distance, fuel, energy or cost), if anything.

        Compared: the total, every month (except one dropped as the oldest of a full list) and the distance of the
        trips the replay rebuilt (from `kept.cut`, within what both lists still hold), the open trip always: a trip
        being driven is never shortened (a source recorded only from the middle of it).
        """

        def short(new: Totals, old: Totals) -> str | None:
            for name in ("distance", "fuel", "energy"):
                before = getattr(old, name)
                share = 0.0 if name == "distance" else before * REPLAY_SHARE
                if getattr(new, name) < before - max(REPLAY_TOLERANCE, share):
                    return name
            # A tracked cost is never replaced by none (no price recorded and none available at the import: a price
            # sensor excluded from the recorder or not ready yet) nor by less, with the fuel's tolerance.
            if old.cost is not None and (
                new.cost is None or new.cost < old.cost - max(REPLAY_TOLERANCE, old.cost * REPLAY_SHARE)
            ):
                return "cost"
            return None

        if found := short(self.total, tracked["total"]):
            return found
        oldest = min(self.months) if len(self.months) >= MAX_MONTHS else ""
        for key, old in tracked["months"].items():
            if key >= oldest and (found := short(self.months.get(key, Totals()), old)):
                return found
        # Only the trips both lists keep: from the retention cut (and the safety cap when a list reaches it).
        floor = max(kept.cut if kept else datetime.min.replace(tzinfo=dt_util.UTC), _retention_cut())
        for trips in (tracked["trips"], self.trips):
            if len(trips) >= MAX_STORED:
                floor = max(floor, trips[-1].start)

        def driven(trips: list[Trip], trip: Trip | None, total: Totals, start: Totals) -> Totals:
            out = Totals(distance=sum(t.totals.distance for t in trips if t.start >= floor))
            if trip is not None:
                out.distance += total.distance - start.distance
            return out

        old_trips = driven(tracked["trips"], tracked["trip"], tracked["total"], tracked["_trip_start"])
        new_trips = driven(self.trips, self.trip, self.total, self._trip_start)
        return "distance in trips" if short(new_trips, old_trips) else None

    def _kept_before(self, first: datetime, hourly_until: datetime | None = None) -> _Kept:
        """What a replay starting at `first` does not fully rebuild: the months before the next month start.

        With hourly statistics (readings not exact to the minute up to `hourly_until`), the months that start before
        it are kept too: an hourly reading cannot split exactly what the tracking counted before the month start from
        what came after (a UTC hour across a local midnight with a half-hour offset, a mean over the hour), and the
        tracking has these months in full.
        """
        cut = _next_month_start(dt_util.as_local(first))
        while hourly_until is not None and cut <= hourly_until:
            cut = _next_month_start(dt_util.as_local(cut))
        key = dt_util.as_local(cut).strftime("%Y-%m")
        replaced = _sum(v for k, v in self.months.items() if k >= key)
        kept = _Kept(
            cut=cut,
            key=key,
            since=self.since,
            total=_plus(self.total, replaced, -1),
            months={k: v for k, v in self.months.items() if k < key},
            trips=[],
            events={},
        )
        kept.trips = [t for t in self.trips if kept.keeps(t.start)]
        kept.events = {
            kind: [e for e in level.events if e.source != "manual" and kept.keeps(e.time)]
            for kind, level in self._levels.items()
        }
        return kept

    def _merge_kept(self, kept: _Kept) -> None:
        """Put back what the replay did not fully cover; the replayed months from `kept.key` on stay."""
        before = _sum(v for k, v in self.months.items() if k < kept.key)
        # Shift the totals (and the open trip's start, so its own figures stay) by what is kept minus what was replaced.
        offset = _plus(kept.total, before, -1)
        self.total = _plus(self.total, offset)
        self._trip_start = _plus(self._trip_start, offset)
        self.since = kept.since
        self.months = {**kept.months, **{k: v for k, v in self.months.items() if k >= kept.key}}
        for old in sorted(self.months)[:-MAX_MONTHS]:
            del self.months[old]
        # A trip kept across the cut (tracked from before it) has its part after the cut in the replay too, as a trip of
        # its own when the replay starts in the middle of it (the first recorded reading of the odometer): not twice.
        kept_end = max((t.end or t.start for t in kept.trips), default=None)
        self.trips = sorted(
            [
                *kept.trips,
                *(t for t in self.trips if not kept.keeps(t.start) and (kept_end is None or t.start > kept_end)),
            ],
            key=lambda t: t.start,
            reverse=True,
        )
        for kind, level in self._levels.items():
            level.events = sorted(
                [*kept.events[kind], *(e for e in level.events if not kept.keeps(e.time))],
                key=lambda e: e.time,
                reverse=True,
            )
        self._prune()

    # ── Storage ─────────────────────────────────────────────────────────────

    async def async_load(self) -> None:
        stored = await self._store.async_load()
        now = dt_util.utcnow()
        if stored:
            try:
                self._load(stored)
            except (KeyError, TypeError, ValueError, AttributeError):
                _LOGGER.exception("Stored data of %s could not be read; starting again", self.name)
                self._reset_data(now)
        self._prune()  # what got older than the days kept while stopped
        # A trip still open in the store ended while Home Assistant was stopped (once the gap has passed): not
        # announced, as for a trip closed in a replay.
        closing = self.trip
        updated = self._end_trip_if_stopped(now)
        if updated and closing is not None and self.trips and self.trips[0] is closing:
            self._announced = closing.start
        updated |= self._close_charger_session(now)
        if self._read_current(now) or updated or not stored:
            self._store.async_delay_save(self._dump, SAVE_DELAY)

    def _load(self, data: dict[str, Any]) -> None:
        self.since = dt_util.parse_datetime(str(data.get("since"))) or dt_util.utcnow()
        self.total = Totals.load(data.get("total"))
        self.months = {str(k): Totals.load(v) for k, v in (data.get("months") or {}).items()}
        self.odometer = _float(data.get("odometer"))
        self.trips = [t for d in data.get("trips") or [] if (t := Trip.load(d))]
        self.trip = None
        if (open_trip := data.get("trip")) and (trip := Trip.load(open_trip)):
            self.trip = trip
            self._trip_start = Totals.load(open_trip.get("start_totals"))
        for kind in (FUEL, ENERGY):
            raw = data.get(kind) or {}
            self._levels[kind] = _Level(
                ref=_float(raw.get("ref")),
                events=[e for d in raw.get("events") or [] if (e := Refill.load(d))],
                consumed_since_event=bool(raw.get("consumed_since_event", True)),
                seen=_time(raw.get("seen")),
                resolution=_positive(raw.get("resolution")),
            )
        self._charger = _Charger.load(data.get("charger"))
        # Imports before 0.2.2 (stored as `true`) could be wrong (a level next to its quantity, 0 L hourly trips,
        # no cost for a stable price): done again once.
        imported = data.get("history_imported")
        self.history_imported = (
            isinstance(imported, int) and not isinstance(imported, bool) and imported >= HISTORY_IMPORT_VERSION
        )
        self.history_from = _time(data.get("history_from"))
        # Stores before 1.15.0: the fuel type did not choose the price.
        self._priced_type = str(data.get("priced_type") or DEFAULT_FUEL_TYPE)
        self._priced_from = _time(data.get("priced_from"))
        # Stores before 1.4.0: the trips already listed were announced when they closed.
        self._announced = (
            _time(data.get("trip_announced"))
            if "trip_announced" in data
            else (self.trips[0].start if self.trips else None)
        )
        self._known_prices = {
            str(k): price for k, v in (data.get("prices") or {}).items() if (price := _float(v)) is not None
        }
        service = data.get("service")
        if (
            isinstance(service, dict)
            and _float(service.get("odometer")) is not None
            and _positive(service.get("interval"))
        ):
            self.service = {
                "odometer": _float(service["odometer"]),
                "date": service.get("date"),
                "interval": _float(service["interval"]),
            }

    def _dump(self) -> dict[str, Any]:
        return {
            "since": self.since.isoformat(),
            "total": asdict(self.total),
            "months": {k: asdict(v) for k, v in self.months.items()},
            "odometer": self.odometer,
            "trip": {**self.trip.dump(), "start_totals": asdict(self._trip_start)} if self.trip else None,
            "trips": [t.dump() for t in self.trips],
            **{
                kind: {
                    "ref": level.ref,
                    "events": [e.dump() for e in level.events],
                    "consumed_since_event": level.consumed_since_event,
                    "seen": _iso(level.seen),
                    "resolution": level.resolution,
                }
                for kind, level in self._levels.items()
            },
            "charger": self._charger.dump(),
            "history_imported": HISTORY_IMPORT_VERSION if self.history_imported else 0,
            "history_from": _iso(self.history_from),
            "priced_type": self._priced_type,
            "priced_from": _iso(self._priced_from),
            "trip_announced": _iso(self._announced),
            "prices": dict(self._known_prices),
            "service": dict(self.service) if self.service else None,
        }

    # ── Service reminder ────────────────────────────────────────────────────

    @callback
    def async_log_service(self, odometer: float | None = None, interval: float | None = None) -> None:
        """A service was done: at `odometer` (the odometer sensor's unit), else the current odometer.

        `interval`: the distance to the next one (the odometer sensor's unit), else the one logged before; 0 turns the
        reminder off.
        """
        factor = _UNIT_FACTORS[CONF_ODOMETER].get(self.odometer_unit, 1.0)
        if interval is not None and interval <= 0:
            self.service = None
        else:
            at = odometer * factor if odometer is not None else self.odometer
            every = interval * factor if interval is not None else (self.service or {}).get("interval")
            if at is None:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_odometer")
            if not every:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_interval")
            self.service = {"odometer": at, "date": dt_util.utcnow().isoformat(), "interval": every}
        self._store.async_delay_save(self._dump, SAVE_DELAY)
        self._notify_listeners()

    def service_remaining(self) -> float | None:
        """Kilometres left before the next service (negative once overdue), None without a reminder."""
        if not self.service or self.odometer is None:
            return None
        return round(self.service["odometer"] + self.service["interval"] - self.odometer, 1)

    # ── CSV export ──────────────────────────────────────────────────────────

    def export_rows(self) -> list[dict[str, Any]]:
        """Every trip, refuel and charge kept, newest first, in the units chosen: one row each, the same columns."""
        rows: list[dict[str, Any]] = []
        rows += [{"type": "trip", **self._trip_summary(t, self.imperial)} for t in self.trips]
        rows += [{"type": "refuel", **e.summary("liters", self.imperial)} for e in self.refuels]
        rows += [{"type": "charge", **e.summary("energy", self.imperial)} for e in self.charges]
        for row in rows:
            row.setdefault("start", row.get("time"))
        rows.sort(key=lambda r: str(r.get("start") or ""), reverse=True)
        return rows

    async def async_save(self) -> None:
        """Write now (on unload: a reload must lose nothing)."""
        await self._store.async_save(self._dump())

    async def async_remove(self) -> None:
        await self._store.async_remove()

    # ── Figures ─────────────────────────────────────────────────────────────

    @property
    def driving(self) -> bool:
        return self.trip is not None

    @property
    def units(self) -> str:
        return UNITS_IMPERIAL if self.imperial else UNITS_METRIC

    def current_trip(self, imperial: bool | None = None) -> dict[str, Any] | None:
        """The trip in progress (end None), else the last finished one (in the units chosen unless `imperial`)."""
        imperial = self.imperial if imperial is None else imperial
        if self.trip is not None:
            return self._trip_summary(Trip(self.trip.start, None, self.total.minus(self._trip_start)), imperial)
        return self._trip_summary(self.trips[0], imperial) if self.trips else None

    def _trip_summary(self, trip: Trip, imperial: bool) -> dict[str, Any]:
        """A trip for the card, the sensors and the event: estimated when its measured use is mostly rounding."""
        return trip.summary(self.co2, imperial, self._estimate(trip))

    def _estimate(self, trip: Trip) -> Totals | None:
        """The trip's figures with the fuel / energy of a coarse sensor estimated from its distance; None: as measured.

        A sensor in whole litres sees a short trip use 0 or 1 L: the drop is mostly rounding (0 L/100 km, then 9.5).
        Under `ESTIMATE_STEPS` steps of the sensor, the use is the distance times the average consumption around the
        trip, and the cost follows at the current price. Only what is shown: the measured trips, months and total are
        kept.
        """
        measured = trip.totals
        if measured.distance <= 0:
            return None
        out = measured.copy()
        changed = False
        for kind, tracked, price in (
            (FUEL, self.tracks_fuel, self.fuel_price),
            (ENERGY, self.tracks_energy, self.electricity_price),
        ):
            resolution = self._levels[kind].resolution
            rate = self._rate(kind, trip.start) if tracked and resolution else None
            if rate is None or measured.distance * rate >= ESTIMATE_STEPS * resolution:
                continue
            expected = measured.distance * rate
            setattr(out, kind, expected)
            if price is not None:
                out.cost = (out.cost or 0.0) + (expected - getattr(measured, kind)) * price
            changed = True
        return out if changed else None

    def _rate(self, kind: str, when: datetime) -> float | None:
        """L or kWh per km measured over the months up to `when` covering `ESTIMATE_WINDOW_KM`, else the whole
        period."""
        key = dt_util.as_local(when).strftime("%Y-%m")
        distance = used = 0.0
        for month in sorted((k for k in self.months if k <= key), reverse=True):
            distance += self.months[month].distance
            used += getattr(self.months[month], kind)
            if distance >= ESTIMATE_WINDOW_KM:
                break
        if distance < ESTIMATE_WINDOW_KM:
            distance, used = self.total.distance, getattr(self.total, kind)
        return used / distance if distance >= MIN_DISTANCE and used > 0 else None

    def month_totals(self) -> tuple[str, Totals]:
        key = dt_util.as_local(dt_util.utcnow()).strftime("%Y-%m")
        return key, self.months.get(key) or Totals()

    @staticmethod
    def month_start() -> datetime:
        """Start of the current month (local time): when the monthly totals went back to zero."""
        return dt_util.start_of_local_day().replace(day=1)

    def months_summary(self) -> list[dict[str, Any]]:
        """Every stored month, oldest first, with the current month even before anything happened in it."""
        key, current = self.month_totals()
        months = {**self.months, key: current}
        return [{"month": k, **months[k].summary(self.co2, self.imperial)} for k in sorted(months)[-MAX_MONTHS:]]

    @property
    def refuels(self) -> list[Refill]:
        return self._levels[FUEL].events

    @property
    def charges(self) -> list[Refill]:
        return self._levels[ENERGY].events

    def average(self, kind: str, imperial: bool | None = None) -> float | None:
        """All-time L/100 km (`fuel`) or kWh/100 km (`energy`); mpg or mi/kWh in imperial units (the option's unless
        `imperial`)."""
        imperial = self.imperial if imperial is None else imperial
        return self.total.summary(None, imperial)[f"{kind}_consumption"]

    def lease_status(self, imperial: bool | None = None) -> dict[str, Any] | None:
        """Where the lease allowance stands (km, or miles in imperial units), None without a lease."""
        if self.lease is None:
            return None
        months = [{"month": key, "distance": totals.distance} for key, totals in sorted(self.months.items())]
        status = self.lease.status(self.odometer, months, tracked_from=dt_util.as_local(self.since).date())
        imperial = self.imperial if imperial is None else imperial
        return to_miles(status, KM_PER_MILE) if imperial else status

    def attributes(self) -> dict[str, Any]:
        """Everything the card shows (exact keys: the card relies on them)."""
        month_key, month = self.month_totals()
        # Imperial units: miles, US gallons, prices per gallon (the figures below too, same keys).
        miles = KM_PER_MILE if self.imperial else 1.0
        gallons = LITERS_PER_GALLON if self.imperial else 1.0
        return {
            "vehicle": self.name,
            "entry_id": self.entry_id,
            "kind": self.kind,
            "currency": self.currency,
            "units": self.units,
            "odometer": _round(None if self.odometer is None else self.odometer / miles, 1),
            "odometer_unit": self.odometer_unit,
            "fuel_quantity": _round(None if (q := self.fuel_quantity) is None else q / gallons, 2),
            "fuel_level": _round(self.fuel_level, 1),
            "tank_capacity": _round(cap / gallons, 1) if (cap := self.tank_capacity) and self.imperial else cap,
            "battery_energy": _round(self.battery_energy, 2),
            "battery_level": _round(self.battery_level, 1),
            "battery_capacity": self.battery_capacity,
            "fuel_price": _round(None if (p := self.fuel_price) is None else p * gallons, 3),
            "electricity_price": _round(self.electricity_price, 3),
            "driving": self.driving,
            "trip": self.current_trip(),
            "fuel_type": self.fuel_type if self.tracks_fuel else None,
            "month": {"month": month_key, **month.summary(self.co2, self.imperial)},
            "total": {"since": self.since.isoformat(), **self.total.summary(self.co2, self.imperial)},
            "months": self.months_summary(),
            "trips": [self._trip_summary(t, self.imperial) for t in self.trips[:MAX_TRIPS]],
            "refuels": [e.summary("liters", self.imperial) for e in self.refuels[:MAX_EVENTS]],
            "charges": [e.summary("energy", self.imperial) for e in self.charges[:MAX_EVENTS]],
            # Everything kept (`HISTORY_DAYS`): the lists above only hold the newest.
            "trip_count": len(self.trips),
            "refuel_count": len(self.refuels),
            "charge_count": len(self.charges),
            "lease": self.lease_status(),
        }


def _valid(state: State) -> bool:
    return state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)


def _next_month_start(local: datetime) -> datetime:
    """Start of the local month after the one of `local` (a local time), in UTC."""
    year, month = (local.year + 1, 1) if local.month == 12 else (local.year, local.month + 1)
    return dt_util.as_utc(local.replace(year=year, month=month, day=1, hour=0, minute=0, second=0, microsecond=0))


def _positive(value: Any) -> float | None:
    number = _float(value)
    return number if number is not None and number > 0 else None
