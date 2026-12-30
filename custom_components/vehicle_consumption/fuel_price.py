"""The price sensor of the vehicle's fuel, among those of Carburants France, Tankerkönig and Fuel Compare.

A station or a best price has one sensor per fuel, told apart by the fuel in the unique ID:
- Carburants France (`carburants_france`): `<entry id>_<fuel>_best` (sensor.py, `BestPriceSensor`) and
  `<entry id>_<station id>_<fuel>_price` (entity.py, `StationFuelEntity`);
- Tankerkönig (`tankerkoenig`, Home Assistant core): `<station id>_<fuel>` (sensor.py, `FuelPriceSensor`), no best;
- Fuel Compare (`fuelcompare_ie`): `fuelcompare_ie_[<source>_]<station id>_<fuel>` (sensor.py), no best.
"""

from __future__ import annotations

import re
from bisect import bisect_right
from datetime import datetime
from functools import partial
from typing import Any

from homeassistant.const import ATTR_RESTORED, STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

CARBURANTS_FRANCE = "carburants_france"
FUEL_COMPARE = "fuelcompare_ie"
# Platform -> fuel type of the vehicle -> fuel keys there, best match first. `petrol` says no grade: it matches none.
_FUEL_KEYS: dict[str, dict[str, tuple[str, ...]]] = {
    CARBURANTS_FRANCE: {
        "e10": ("e10",),
        "sp95": ("sp95",),
        "sp98": ("sp98",),
        "diesel": ("gazole",),
        "e85": ("e85",),
        "lpg": ("gplc",),
    },
    # E5 is the SP95 of Germany; its SP98 (Super Plus), LPG and E85 are not followed.
    "tankerkoenig": {"e10": ("e10",), "sp95": ("e5",), "diesel": ("diesel",)},
    # The names change with the country: the usual "unleaded" is an E10 in many of them, "premium" is the 98.
    FUEL_COMPARE: {
        "e10": ("e10", "unleaded", "petrol"),
        "sp95": ("unleaded", "petrol"),
        "sp98": ("premium_unleaded_98", "premium_unleaded"),
        "diesel": ("diesel",),
        "e85": ("e85",),
        "lpg": ("lpg",),
    },
}
_KINDS = {CARBURANTS_FRANCE: "_best|_price", "tankerkoenig": "", FUEL_COMPARE: ""}
# Fuels that can be picked and are no match of a fuel type.
_OTHER_KEYS = {FUEL_COMPARE: ("premium_diesel", "cng")}


def _unique_id(platform: str) -> re.Pattern[str]:
    keys = {key for fuels in _FUEL_KEYS[platform].values() for key in fuels} | {*_OTHER_KEYS.get(platform, ())}
    # The shortest source, so the longest fuel: `premium_unleaded` is not the `unleaded` of a source in `premium_`.
    return re.compile(rf"^(?P<source>.+?_)(?P<fuel>{'|'.join(sorted(keys))})(?P<kind>{_KINDS[platform]})$")


_UNIQUE_IDS = {platform: _unique_id(platform) for platform in _FUEL_KEYS}


@callback
def async_fuel_price_entity(hass: HomeAssistant, picked: str | None, fuel_type: str, fixed: bool) -> str | None:
    """Entity ID of the sensor to read the fuel price from.

    A Carburants France, Tankerkönig or Fuel Compare sensor picked for another fuel gives way to the same one (best
    price or station) for the vehicle's fuel; any other sensor picked is kept. Without a sensor nor a fixed price: the
    fuel's best price (Carburants France).
    """
    registry = er.async_get(hass)
    if picked is None:
        if fixed or (fuels := _FUEL_KEYS[CARBURANTS_FRANCE].get(fuel_type)) is None:
            return None
        best = (
            entry.entity_id
            for entry in registry.entities.values()
            if entry.platform == CARBURANTS_FRANCE
            and not entry.disabled
            and entry.unique_id.endswith(f"_{fuels[0]}_best")
        )
        return min(best, default=None)
    entry = registry.async_get(picked)
    if (
        entry is None
        or (fuels := _FUEL_KEYS.get(entry.platform, {}).get(fuel_type)) is None
        or not (match := _UNIQUE_IDS[entry.platform].match(entry.unique_id))
        # A premium diesel is a diesel, picked on purpose.
        or (fuel_type, match["fuel"]) == ("diesel", "premium_diesel")
    ):
        return picked
    for fuel in fuels:
        found = registry.async_get_entity_id("sensor", entry.platform, f"{match['source']}{fuel}{match['kind']}")
        if found is not None and _is_followed(hass, registry.async_get(found)):
            return found
    # A fuel that is not followed there, or a disabled sensor: the price picked is better than none.
    return picked


@callback
def _is_followed(hass: HomeAssistant, entry: er.RegistryEntry | None) -> bool:
    """Whether a sensor has the price of a fuel. Fuel Compare has one for every fuel of a country, unavailable when the
    station does not sell it (`restored`: not loaded yet, nothing is known)."""
    if entry is None or entry.disabled:
        return False
    if entry.platform != FUEL_COMPARE or (state := hass.states.get(entry.entity_id)) is None:
        return True
    return state.state != STATE_UNAVAILABLE or bool(state.attributes.get(ATTR_RESTORED))


@callback
def async_is_settled(hass: HomeAssistant, entity_id: str, fuel_type: str) -> bool:
    """Whether the past can be priced with a sensor: Fuel Compare may have no price for now, and another fuel or none
    then stands in for the vehicle's."""
    entry = er.async_get(hass).async_get(entity_id)
    if entry is None or entry.platform != FUEL_COMPARE or fuel_type not in _FUEL_KEYS[FUEL_COMPARE]:
        return True
    match = _UNIQUE_IDS[FUEL_COMPARE].match(entry.unique_id)
    if match is None or match["fuel"] not in _FUEL_KEYS[FUEL_COMPARE][fuel_type]:
        return False
    state = hass.states.get(entity_id)
    return state is not None and state.state != STATE_UNAVAILABLE


class PriceHistory:
    """The recorded prices of a sensor, oldest first: the price at any date since the first one known."""

    def __init__(self, prices: list[tuple[datetime, float]]) -> None:
        prices.sort()
        self._times = [when for when, _ in prices]
        self._prices = [price for _, price in prices]

    @property
    def start(self) -> datetime | None:
        """When the first price known was recorded."""
        return self._times[0] if self._times else None

    def at(self, when: datetime) -> float | None:
        """The price at `when`; None before the first one recorded."""
        index = bisect_right(self._times, when)
        return self._prices[index - 1] if index else None


@callback
def async_knows_fuel(hass: HomeAssistant, entity_id: str) -> bool:
    """Whether the sensor is one of an integration whose fuels are told apart here."""
    entry = er.async_get(hass).async_get(entity_id)
    return entry is not None and entry.platform in _FUEL_KEYS


async def async_price_history(
    hass: HomeAssistant, entity_id: str, start: datetime, end: datetime | None = None
) -> PriceHistory:
    """What the recorder kept of a price sensor in [start, end) (None: now): its states, the hourly statistics before
    them."""
    from homeassistant.components.recorder import get_instance, history, statistics  # noqa: PLC0415

    recorder = get_instance(hass)
    states = await recorder.async_add_executor_job(
        partial(
            history.get_significant_states,
            hass,
            start,
            end,
            [entity_id],
            significant_changes_only=False,
            no_attributes=True,
        )
    )
    prices = [
        (state.last_updated, price) for state in states.get(entity_id, []) if (price := _price(state.state)) is not None
    ]
    first = min((when for when, _ in prices), default=end or dt_util.utcnow())
    rows = await recorder.async_add_executor_job(
        statistics.statistics_during_period, hass, start, first, {entity_id}, "hour", None, {"mean"}
    )
    for row in rows.get(entity_id, []):
        when, price = dt_util.utc_from_timestamp(row["start"]), _price(row.get("mean"))
        if price is not None and when < first:
            prices.append((when, round(price, 3)))
    return PriceHistory(prices)


def _price(value: Any) -> float | None:
    try:
        price = float(value)
    except (TypeError, ValueError):
        return None
    return price if 0 <= price < float("inf") else None
