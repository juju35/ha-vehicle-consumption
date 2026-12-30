"""The price sensor of the vehicle's fuel, among those of Carburants France (`carburants_france`).

A station or a best price has one sensor per fuel, told apart by the fuel in the unique ID: `<entry id>_<fuel>_best`
(sensor.py, `BestPriceSensor`) and `<entry id>_<station id>_<fuel>_price` (entity.py, `StationFuelEntity`).
"""

from __future__ import annotations

import re
from bisect import bisect_right
from datetime import datetime
from functools import partial
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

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
def async_from_carburants_france(hass: HomeAssistant, entity_id: str) -> bool:
    entry = er.async_get(hass).async_get(entity_id)
    return entry is not None and entry.platform == PLATFORM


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
