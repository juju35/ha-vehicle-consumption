"""The price sensor of the vehicle's fuel, among those of Carburants France (`carburants_france`).

A station or a best price has one sensor per fuel, told apart by the fuel in the unique ID: `<entry id>_<fuel>_best`
(sensor.py, `BestPriceSensor`) and `<entry id>_<station id>_<fuel>_price` (entity.py, `StationFuelEntity`).
"""

from __future__ import annotations

import re

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

PLATFORM = "carburants_france"
# Fuel type of the vehicle -> fuel key of Carburants France. `petrol` says no grade: it matches none.
_FUEL_KEYS = {"e10": "e10", "sp95": "sp95", "sp98": "sp98", "diesel": "gazole", "e85": "e85", "lpg": "gplc"}
_UNIQUE_ID = re.compile(rf"^(?P<source>.+_)(?:{'|'.join(_FUEL_KEYS.values())})(?P<kind>_best|_price)$")


@callback
def async_fuel_price_entity(hass: HomeAssistant, picked: str | None, fuel_type: str, fixed: bool) -> str | None:
    """Entity ID of the sensor to read the fuel price from.

    A Carburants France sensor picked for another fuel gives way to the same one (best price or station) for the
    vehicle's fuel; any other sensor picked is kept. Without a sensor nor a fixed price: the fuel's best price.
    """
    if (fuel := _FUEL_KEYS.get(fuel_type)) is None or (picked is None and fixed):
        return picked
    registry = er.async_get(hass)
    if picked is None:
        best = (
            entry.entity_id
            for entry in registry.entities.values()
            if entry.platform == PLATFORM and not entry.disabled and entry.unique_id.endswith(f"_{fuel}_best")
        )
        return min(best, default=None)
    entry = registry.async_get(picked)
    if entry is None or entry.platform != PLATFORM or not (match := _UNIQUE_ID.match(entry.unique_id)):
        return picked
    found = registry.async_get_entity_id("sensor", PLATFORM, f"{match['source']}{fuel}{match['kind']}")
    # A fuel that is not followed there, or a disabled sensor: the price picked is better than none.
    if found is None or (other := registry.async_get(found)) is None or other.disabled:
        return picked
    return found
