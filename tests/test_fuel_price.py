"""The price sensor picked from the vehicle's fuel type (Carburants France)."""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from custom_components.vehicle_consumption.const import (
    CONF_FUEL_PRICE,
    CONF_FUEL_PRICE_ENTITY,
    CONF_FUEL_QUANTITY,
    CONF_FUEL_TYPE,
    CONF_ODOMETER,
    FUEL_CO2,
    FUEL_TYPES,
)

from .conftest import FUEL, ODOMETER, setup_vehicle, state_of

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


async def test_disabled_sensor_is_not_used(hass: HomeAssistant) -> None:
    picked = _sensor(hass, "abc_sp98_best", 1.93)
    disabled = _sensor(hass, "abc_e10_best", 1.81)
    er.async_get(hass).async_update_entity(disabled, disabled_by=er.RegistryEntryDisabler.USER)
    assert await _price(hass, {CONF_FUEL_PRICE_ENTITY: picked, CONF_FUEL_TYPE: "e10"}) == 1.93
