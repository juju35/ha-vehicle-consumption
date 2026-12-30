"""The price sensor picked from the vehicle's fuel type (Carburants France, Tankerkönig, Fuel Compare)."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.components.recorder.statistics import async_import_statistics
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry
from pytest_homeassistant_custom_component.components.recorder.common import async_wait_recording_done

from custom_components.vehicle_consumption.const import (
    CONF_BATTERY_CAPACITY,
    CONF_BATTERY_ENERGY,
    CONF_BATTERY_LEVEL,
    CONF_DEVICE_ID,
    CONF_FUEL_PRICE,
    CONF_FUEL_PRICE_ENTITY,
    CONF_FUEL_QUANTITY,
    CONF_FUEL_TYPE,
    CONF_NAME,
    CONF_ODOMETER,
    DOMAIN,
    FUEL_CO2,
    FUEL_TYPES,
)
from custom_components.vehicle_consumption.fuel_price import async_fuel_price_entity, async_is_settled
from custom_components.vehicle_consumption.tracker import HISTORY_IMPORT_VERSION

from .conftest import BATTERY_LEVEL, FUEL, KM, KWH, LITERS, ODOMETER, setup_vehicle, state_of
from .test_history import _metadata

EURO = {"unit_of_measurement": "€/L"}
PRICES = {
    "abc_sp98_best": 1.93,
    "abc_e10_best": 1.81,
    "abc_gazole_best": 1.7,
    "abc_e10_full_tank": 90,
    "abc_35000_sp98_price": 1.95,
    "abc_35000_e10_price": 1.83,
    "abc_35001_e10_price": 1.84,
}


def _sensor(hass: HomeAssistant, unique_id: str, price: float, platform: str = "carburants_france") -> str:
    entity_id = (
        er.async_get(hass).async_get_or_create("sensor", platform, unique_id, suggested_object_id=unique_id).entity_id
    )
    hass.states.async_set(entity_id, str(price), EURO)
    return entity_id


async def _price(hass: HomeAssistant, options: dict[str, Any]) -> float | None:
    await setup_vehicle(hass, {CONF_ODOMETER: ODOMETER, CONF_FUEL_QUANTITY: FUEL, **options})
    return state_of(hass, "consumption").attributes["fuel_price"]


def test_every_type_has_a_co2_factor() -> None:
    assert set(FUEL_TYPES) == set(FUEL_CO2)


@pytest.mark.parametrize(
    ("options", "price"),
    [
        # The same sensor for the vehicle's fuel: best price, station
        ({CONF_FUEL_PRICE_ENTITY: "sensor.abc_sp98_best", CONF_FUEL_TYPE: "e10"}, 1.81),
        ({CONF_FUEL_PRICE_ENTITY: "sensor.abc_35000_sp98_price", CONF_FUEL_TYPE: "e10"}, 1.83),
        ({CONF_FUEL_PRICE_ENTITY: "sensor.abc_sp98_best", CONF_FUEL_TYPE: "sp98"}, 1.93),
        # No grade given, or a fuel not followed there: the sensor picked
        ({CONF_FUEL_PRICE_ENTITY: "sensor.abc_sp98_best", CONF_FUEL_TYPE: "petrol"}, 1.93),
        ({CONF_FUEL_PRICE_ENTITY: "sensor.abc_sp98_best"}, 1.93),
        ({CONF_FUEL_PRICE_ENTITY: "sensor.abc_35000_sp98_price", CONF_FUEL_TYPE: "diesel"}, 1.95),
        # No sensor picked: the fixed price, else the best price of the fuel
        ({CONF_FUEL_TYPE: "diesel"}, 1.7),
        ({CONF_FUEL_TYPE: "diesel", CONF_FUEL_PRICE: 2.0}, 2.0),
        ({CONF_FUEL_TYPE: "petrol"}, None),
        ({CONF_FUEL_TYPE: "e85"}, None),
    ],
)
async def test_price_follows_fuel_type(hass: HomeAssistant, options: dict[str, Any], price: float | None) -> None:
    for unique_id, value in PRICES.items():
        _sensor(hass, unique_id, value)
    assert await _price(hass, options) == price


async def test_other_sensors_are_kept(hass: HomeAssistant) -> None:
    """A price sensor of another integration, even with a similar unique ID."""
    _sensor(hass, "abc_e10_best", 1.81)
    picked = _sensor(hass, "abc_sp98_best", 1.99, "template")
    assert await _price(hass, {CONF_FUEL_PRICE_ENTITY: picked, CONF_FUEL_TYPE: "e10"}) == 1.99


STATION = "24a381e3-0d72-416d-bfd8-b2f65f6e5802"
OTHER_STATION = "474e5046-deaf-4f9b-9a32-9797b778f047"


@pytest.mark.parametrize(
    ("picked", "fuel_type", "price"),
    [
        (f"{STATION}_diesel", "e10", 1.79),
        (f"{STATION}_diesel", "sp95", 1.85),
        (f"{STATION}_e5", "diesel", 1.68),
        (f"{STATION}_e10", "e10", 1.79),
        # No grade given, or a fuel Tankerkönig does not follow: the sensor picked
        (f"{STATION}_e5", "petrol", 1.85),
        (f"{STATION}_e5", "sp98", 1.85),
        (f"{STATION}_e5", "lpg", 1.85),
        # A fuel this station does not sell: not the one of another station
        (f"{OTHER_STATION}_e10", "diesel", 1.75),
        # No sensor picked: none is chosen among the stations
        (None, "diesel", None),
    ],
)
async def test_tankerkoenig_follows_fuel_type(
    hass: HomeAssistant, picked: str | None, fuel_type: str, price: float | None
) -> None:
    sensors = {
        unique_id: _sensor(hass, unique_id, value, "tankerkoenig")
        for unique_id, value in {
            f"{STATION}_e10": 1.79,
            f"{STATION}_e5": 1.85,
            f"{STATION}_diesel": 1.68,
            f"{OTHER_STATION}_e10": 1.75,
        }.items()
    }
    options = {CONF_FUEL_TYPE: fuel_type} | ({CONF_FUEL_PRICE_ENTITY: sensors[picked]} if picked else {})
    assert await _price(hass, options) == price


IRISH = "fuelcompare_ie_ie_fuelfinder_123"
BRITISH = "fuelcompare_ie_gcpv"


@pytest.mark.parametrize(
    ("picked", "fuel_type", "price"),
    [
        (f"{IRISH}_diesel", "e10", 1.71),
        (f"{IRISH}_premium_unleaded", "sp95", 1.75),
        (f"{IRISH}_unleaded", "sp98", 1.89),
        (f"{IRISH}_unleaded", "diesel", 1.66),
        (f"{IRISH}_premium_diesel", "e10", 1.71),
        # Its E10 is the usual unleaded, its own E10 sensor has never had a price
        (f"{BRITISH}_diesel", "e10", 1.39),
        # A premium diesel is a diesel; no grade given; a fuel not sold there: the sensor picked
        (f"{IRISH}_premium_diesel", "diesel", 1.8),
        (f"{IRISH}_premium_unleaded", "petrol", 1.89),
        (f"{IRISH}_diesel", "e85", 1.66),
        (f"{BRITISH}_diesel", "lpg", 1.45),
    ],
)
async def test_fuel_compare_follows_fuel_type(hass: HomeAssistant, picked: str, fuel_type: str, price: float) -> None:
    """One sensor per fuel of the country, those not sold at the station unavailable; two shapes of unique ID."""
    sensors = {
        unique_id: _sensor(hass, unique_id, value, "fuelcompare_ie")
        for unique_id, value in {
            f"{IRISH}_e10": 1.71,
            f"{IRISH}_unleaded": 1.75,
            f"{IRISH}_premium_unleaded": 1.89,
            f"{IRISH}_diesel": 1.66,
            f"{IRISH}_premium_diesel": 1.8,
            f"{BRITISH}_e10": 0,
            f"{BRITISH}_unleaded": 1.39,
            f"{BRITISH}_diesel": 1.45,
        }.items()
    }
    hass.states.async_set(sensors[f"{BRITISH}_e10"], "unavailable")
    assert await _price(hass, {CONF_FUEL_PRICE_ENTITY: sensors[picked], CONF_FUEL_TYPE: fuel_type}) == price


async def test_fuel_compare_not_loaded_yet(hass: HomeAssistant) -> None:
    """At startup, a sensor that is only restored may have a price later: it is the one of the vehicle's fuel."""
    picked = _sensor(hass, f"{IRISH}_diesel", 1.66, "fuelcompare_ie")
    e10 = _sensor(hass, f"{IRISH}_e10", 1.71, "fuelcompare_ie")
    hass.states.async_set(e10, "unavailable", {"restored": True})
    assert async_fuel_price_entity(hass, picked, "e10", False) == e10


async def test_fuel_compare_chosen_again_once_started(hass: HomeAssistant) -> None:
    """The sensor of the vehicle's fuel, only restored at startup, turns out not to be sold: the one picked is back."""
    picked = _sensor(hass, f"{IRISH}_diesel", 1.66, "fuelcompare_ie")
    e10 = _sensor(hass, f"{IRISH}_e10", 1.71, "fuelcompare_ie")
    hass.states.async_set(e10, "unavailable", {"restored": True})
    hass.set_state(CoreState.starting)
    options = {CONF_ODOMETER: ODOMETER, CONF_FUEL_QUANTITY: FUEL, CONF_FUEL_PRICE_ENTITY: picked, CONF_FUEL_TYPE: "e10"}
    entry = await setup_vehicle(hass, options)
    tracker = entry.runtime_data
    assert tracker.fuel_price_entity == e10

    hass.states.async_set(e10, "unavailable")
    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done(wait_background_tasks=True)
    assert tracker.fuel_price_entity == picked
    # Its price is followed from now on
    hass.states.async_set(picked, "1.6", EURO)
    await hass.async_block_till_done()
    assert state_of(hass, "consumption").attributes["fuel_price"] == 1.6


@pytest.mark.parametrize(("e10", "settled"), [("1.71", True), ("unavailable", False)])
async def test_fuel_compare_without_a_price_does_not_price_the_past(
    recorder_mock, hass: HomeAssistant, freezer, hass_storage, e10: str, settled: bool
) -> None:
    """Nothing is written while the price of the vehicle's fuel is missing: the next start tries again."""
    ids = (f"{IRISH}_diesel", f"{IRISH}_e10")
    _sensor(hass, ids[1], 1.7, "fuelcompare_ie")
    options = {CONF_FUEL_PRICE_ENTITY: f"sensor.{ids[0]}", CONF_FUEL_TYPE: "e10"}
    with patch(
        "custom_components.vehicle_consumption.tracker.async_is_settled",
        side_effect=lambda hass, entity_id, fuel_type: (
            hass.states.async_set(entity_id, e10, EURO) or async_is_settled(hass, entity_id, fuel_type)
        ),
    ):
        attrs = await _reprice(hass, freezer, hass_storage, options, ("fuelcompare_ie", *ids))
    tracker = hass.config_entries.async_get_entry("car").runtime_data
    assert (tracker._priced_type == "e10") is settled
    assert [r["price"] for r in attrs["refuels"]] == ([1.7, 2.0, 1.8, 2.0] if settled else [2.0] * 4)


async def test_disabled_sensor_is_not_used(hass: HomeAssistant) -> None:
    picked = _sensor(hass, "abc_sp98_best", 1.93)
    disabled = _sensor(hass, "abc_e10_best", 1.81)
    er.async_get(hass).async_update_entity(disabled, disabled_by=er.RegistryEntryDisabler.USER)
    assert await _price(hass, {CONF_FUEL_PRICE_ENTITY: picked, CONF_FUEL_TYPE: "e10"}) == 1.93


NOW = datetime(2026, 12, 20, 12, 0, tzinfo=dt_util.UTC)


async def _reprice(
    hass: HomeAssistant,
    freezer,
    hass_storage,
    options: dict[str, Any],
    sensors: tuple[str, str, str] = ("carburants_france", "abc_sp98_best", "abc_e10_best"),
    **stored: Any,
) -> dict:
    """A car tracked for weeks at the price of the first sensor, loaded with `options`; prices known from 1 December."""
    freezer.move_to(NOW)
    platform, *unique_ids = sensors
    for unique_id, first, then in zip(unique_ids, (2.0, 1.8), (1.9, 1.7), strict=True):
        picked = _sensor(hass, unique_id, then, platform)
        for day, price in ((1, first), (10, then)):
            end = 10 if day == 1 else 20
            async_import_statistics(
                hass,
                _metadata(picked, "€/L", mean=True),
                [
                    {"start": datetime(2026, 12, d, h, tzinfo=dt_util.UTC), "mean": price, "min": price, "max": price}
                    for d in range(day, end)
                    for h in range(24)
                ],
            )
    await async_wait_recording_done(hass)

    def refuel(month: int, day: int, source: str = "auto") -> dict[str, Any]:
        time = datetime(2026, month, day, 9, 30, tzinfo=dt_util.UTC).isoformat()
        return {"time": time, "amount": 10, "price": 2.0, "cost": 20.0, "odometer": 9000, "source": source}

    since = datetime(2026, 11, 1, 12, tzinfo=dt_util.UTC).isoformat()
    trip = datetime(2026, 12, 5, 9, tzinfo=dt_util.UTC).isoformat()
    hass_storage["vehicle_consumption.car"] = {
        "version": 1,
        "key": "vehicle_consumption.car",
        "data": {
            "since": since,
            "history_from": since,
            "history_imported": HISTORY_IMPORT_VERSION,
            "odometer": 10000,
            "total": {"distance": 1000, "fuel": 60, "cost": 120},
            "months": {
                "2026-11": {"distance": 500, "fuel": 30, "cost": 60},
                "2026-12": {"distance": 500, "fuel": 30, "cost": 60},
            },
            "trips": [{"start": trip, "end": trip, "distance": 100, "fuel": 5, "cost": 10}],
            "fuel": {"ref": 40, "events": [refuel(12, 15), refuel(12, 6, "manual"), refuel(12, 5), refuel(11, 5)]},
            **stored,
        },
    }
    hass.states.async_set(ODOMETER, "10000", KM)
    hass.states.async_set(FUEL, "40", LITERS)
    entry = MockConfigEntry(
        domain=DOMAIN,
        entry_id="car",
        title="My car",
        data={CONF_DEVICE_ID: "x", CONF_NAME: "My car"},
        options={CONF_ODOMETER: ODOMETER, CONF_FUEL_QUANTITY: FUEL, **options},
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done(wait_background_tasks=True)
    return state_of(hass, "consumption").attributes


SP98 = {CONF_FUEL_PRICE_ENTITY: "sensor.abc_sp98_best"}


async def test_refuels_take_the_price_of_their_date(recorder_mock, hass: HomeAssistant, freezer, hass_storage) -> None:
    """The fuel is chosen: past refuels at its price on their date, not before the first price, nor by hand."""
    attrs = await _reprice(hass, freezer, hass_storage, {**SP98, CONF_FUEL_TYPE: "e10"})
    assert [(r["price"], r["cost"]) for r in attrs["refuels"]] == [(1.7, 17), (2.0, 20), (1.8, 18), (2.0, 20)]
    # E10 is 0.20 €/L cheaper all through December: 30 L; November has no price.
    assert [m["cost"] for m in attrs["months"]] == [60, 54]
    assert attrs["total"]["cost"] == 114
    assert attrs["trips"][0]["cost"] == 9

    # Once: a reload changes nothing more.
    assert await hass.config_entries.async_reload("car")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert state_of(hass, "consumption").attributes["total"]["cost"] == 114


async def test_tankerkoenig_prices_the_past(recorder_mock, hass: HomeAssistant, freezer, hass_storage) -> None:
    options = {CONF_FUEL_PRICE_ENTITY: "sensor.station_e5", CONF_FUEL_TYPE: "e10"}
    sensors = ("tankerkoenig", "station_e5", "station_e10")
    attrs = await _reprice(hass, freezer, hass_storage, options, sensors)
    assert [r["price"] for r in attrs["refuels"]] == [1.7, 2.0, 1.8, 2.0]
    assert attrs["total"]["cost"] == 114


@pytest.mark.parametrize(
    ("fuel_type", "stored"),
    [("petrol", {}), ("sp98", {}), ("e10", {"priced_type": "sp98"})],
)
async def test_past_prices_stay(
    recorder_mock, hass: HomeAssistant, freezer, hass_storage, fuel_type: str, stored: dict[str, Any]
) -> None:
    """No grade, the sensor's own fuel, or another fuel from now on."""
    attrs = await _reprice(hass, freezer, hass_storage, {**SP98, CONF_FUEL_TYPE: fuel_type}, **stored)
    assert {r["price"] for r in attrs["refuels"]} == {2.0}
    assert attrs["total"]["cost"] == 120


async def test_older_prices_imported_later(recorder_mock, hass: HomeAssistant, freezer, hass_storage) -> None:
    """The price history now goes further back: only what was before its former start is priced again."""
    await _reprice(hass, freezer, hass_storage, SP98)
    tracker = hass.config_entries.async_get_entry("car").runtime_data
    for refuel in tracker._levels["fuel"].events:
        refuel.price, refuel.cost = 9.0, 90.0
    tracker._priced_from = datetime(2026, 12, 10, tzinfo=dt_util.UTC)
    assert await hass.config_entries.async_reload("car")
    await hass.async_block_till_done(wait_background_tasks=True)
    refuels = state_of(hass, "consumption").attributes["refuels"]
    assert [r["price"] for r in refuels] == [9.0, 9.0, 2.0, 9.0]


async def test_plugin_hybrid_costs_stay(recorder_mock, hass: HomeAssistant, freezer, hass_storage) -> None:
    """Fuel and electricity share one cost: only the refuels are priced again."""
    hass.states.async_set("sensor.car_battery_energy", "10", KWH)
    options = {**SP98, CONF_FUEL_TYPE: "e10", CONF_BATTERY_ENERGY: "sensor.car_battery_energy"}
    attrs = await _reprice(hass, freezer, hass_storage, options)
    assert attrs["refuels"][0]["price"] == 1.7
    assert attrs["total"]["cost"] == 120


async def test_electric_car_follows_no_fuel_price(hass: HomeAssistant) -> None:
    _sensor(hass, "abc_gazole_best", 1.7)
    options = {CONF_BATTERY_LEVEL: BATTERY_LEVEL, CONF_BATTERY_CAPACITY: 50.0, CONF_ODOMETER: ODOMETER}
    entry = await setup_vehicle(hass, {**options, CONF_FUEL_TYPE: "diesel"})
    assert entry.runtime_data.fuel_price_entity is None


async def test_another_fuel_does_not_price_the_past(recorder_mock, hass: HomeAssistant, freezer, hass_storage) -> None:
    """SP98 then E10, whose price is known from earlier: the refuels before it were not E10."""
    former = datetime(2026, 12, 10, tzinfo=dt_util.UTC).isoformat()
    options = {**SP98, CONF_FUEL_TYPE: "e10"}
    attrs = await _reprice(hass, freezer, hass_storage, options, priced_type="sp98", priced_from=former)
    assert {r["price"] for r in attrs["refuels"]} == {2.0}


async def test_nothing_new_writes_nothing(recorder_mock, hass: HomeAssistant, freezer, hass_storage) -> None:
    await _reprice(hass, freezer, hass_storage, SP98)
    tracker = hass.config_entries.async_get_entry("car").runtime_data
    with patch.object(tracker, "_changed") as changed:
        assert not await tracker.async_reprice_fuel()
    changed.assert_not_called()
