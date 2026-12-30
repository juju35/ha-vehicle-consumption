"""Config flow for Vehicle Consumption: one entry per vehicle device.

Steps: `user` (the vehicle device and a name), `sensors` (prefilled by the auto-detection, home charger included),
`prices`.
The device and the name go in the entry data, everything else in the options (changed by the options flow).
Volumes are typed in the units shown (US gallons and prices per gallon with imperial units) and stored in litres.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.selector import (
    DateSelector,
    DeviceSelector,
    DeviceSelectorConfig,
    EntityFilterSelectorConfig,
    EntitySelector,
    EntitySelectorConfig,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
)
from homeassistant.util.unit_system import US_CUSTOMARY_SYSTEM

from .charger import async_detect_charger
from .const import (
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
    CONF_LEASE_DISTANCE,
    CONF_LEASE_EXTRA_PRICE,
    CONF_LEASE_MONTHS,
    CONF_LEASE_START,
    CONF_LEASE_START_ODOMETER,
    CONF_NAME,
    CONF_ODOMETER,
    CONF_REFUEL_THRESHOLD,
    CONF_TANK_CAPACITY,
    CONF_TRIP_GAP,
    CONF_UNITS,
    DEFAULT_CHARGE_THRESHOLD,
    DEFAULT_CO2_ELECTRICITY,
    DEFAULT_FUEL_TYPE,
    DEFAULT_REFUEL_THRESHOLD,
    DEFAULT_TRIP_GAP,
    DEFAULT_UNITS,
    DOMAIN,
    FUEL_TYPES,
    LEASE_KEYS,
    SENSOR_KEYS,
    UNIT_SYSTEMS,
    UNITS_IMPERIAL,
    UNITS_METRIC,
)
from .detect import async_detect
from .tracker import KM_PER_MILE, LITERS_PER_GALLON

_SENSOR = EntitySelector(EntitySelectorConfig(domain="sensor"))
_CHARGER = EntitySelector(EntitySelectorConfig(domain="sensor", device_class="energy"))
_PRICE_ENTITY = EntitySelector(EntitySelectorConfig(domain=["sensor", "input_number", "number"]))
_ENERGY_SOURCES = tuple(key for key in SENSOR_KEYS if key != CONF_ODOMETER)
_PRICE_KEYS = (
    CONF_FUEL_PRICE_ENTITY,
    CONF_FUEL_PRICE,
    CONF_ELECTRICITY_PRICE_ENTITY,
    CONF_ELECTRICITY_PRICE,
    CONF_FUEL_TYPE,
    CONF_CO2_ELECTRICITY,
    CONF_UNITS,
)
_FUEL_TYPE = SelectSelector(
    SelectSelectorConfig(options=list(FUEL_TYPES), mode=SelectSelectorMode.DROPDOWN, translation_key=CONF_FUEL_TYPE)
)
_UNITS = SelectSelector(
    SelectSelectorConfig(options=list(UNIT_SYSTEMS), mode=SelectSelectorMode.DROPDOWN, translation_key=CONF_UNITS)
)
_TUNING = (
    (CONF_TRIP_GAP, DEFAULT_TRIP_GAP),
    (CONF_REFUEL_THRESHOLD, DEFAULT_REFUEL_THRESHOLD),
    (CONF_CHARGE_THRESHOLD, DEFAULT_CHARGE_THRESHOLD),
)


# Options stored in litres (or per litre) and typed in US gallons (or per gallon) with imperial units: the factor
# from the value typed to the value stored.
_GALLON_FACTORS = {
    CONF_TANK_CAPACITY: LITERS_PER_GALLON,
    CONF_REFUEL_THRESHOLD: LITERS_PER_GALLON,
    CONF_FUEL_PRICE: 1 / LITERS_PER_GALLON,
}
# Decimals of each value shown in gallons: what one would type (a price to the tenth of a cent).
_GALLON_DIGITS = {CONF_TANK_CAPACITY: 2, CONF_REFUEL_THRESHOLD: 2, CONF_FUEL_PRICE: 3}


def _to_stored(values: dict[str, Any], imperial: bool) -> dict[str, Any]:
    """The values typed (gal, per gal with imperial units) as stored (L, per L)."""
    if not imperial:
        return values
    return {k: v * _GALLON_FACTORS[k] if k in _GALLON_FACTORS and v is not None else v for k, v in values.items()}


def _to_shown(values: dict[str, Any], imperial: bool) -> dict[str, Any]:
    """The values stored (L, per L) as shown in the form (gal, per gal with imperial units), rounded for typing."""
    if not imperial:
        return values
    return {
        k: round(v / _GALLON_FACTORS[k], _GALLON_DIGITS[k]) if k in _GALLON_DIGITS and isinstance(v, int | float) else v
        for k, v in values.items()
    }


def _number(minimum: float, maximum: float, step: float | str, unit: str | None = None) -> NumberSelector:
    return NumberSelector(
        NumberSelectorConfig(min=minimum, max=maximum, step=step, mode=NumberSelectorMode.BOX, unit_of_measurement=unit)
    )


def _sensors_schema(imperial: bool) -> vol.Schema:
    """Source sensors and capacities; values come in as suggestions, so an optional field can be emptied."""
    # Gallons from litres are rarely a multiple of 0.1: any step, so a converted value is never refused.
    tank = _number(0.3, 132, "any", "gal") if imperial else _number(1, 500, 0.1, "L")
    return vol.Schema(
        {
            vol.Required(CONF_ODOMETER): _SENSOR,
            **{vol.Optional(key): _SENSOR for key in _ENERGY_SOURCES},
            vol.Optional(CONF_TANK_CAPACITY): tank,
            vol.Optional(CONF_BATTERY_CAPACITY): _number(1, 300, 0.1, "kWh"),
            vol.Optional(CONF_CHARGER_ENERGY): _CHARGER,
        }
    )


def _prices_schema(currency: str, tuning: bool, imperial: bool, units: str) -> vol.Schema:
    """The prices and CO₂ factors, the units and (options flow) the tuning; volumes in the units shown (`imperial`)."""
    volume = "gal" if imperial else "L"
    schema: dict[Any, Any] = {
        # The fuel type picks the price among those of a station (fuel_price.py), gives the CO₂ per litre burnt.
        vol.Optional(CONF_FUEL_TYPE, default=DEFAULT_FUEL_TYPE): _FUEL_TYPE,
        vol.Optional(CONF_FUEL_PRICE_ENTITY): _PRICE_ENTITY,
        vol.Optional(CONF_FUEL_PRICE): _number(0, 400 if imperial else 100, "any", f"{currency}/{volume}"),
        vol.Optional(CONF_ELECTRICITY_PRICE_ENTITY): _PRICE_ENTITY,
        vol.Optional(CONF_ELECTRICITY_PRICE): _number(0, 100, "any", f"{currency}/kWh"),
        # CO₂ of the grid, per kWh charged.
        vol.Optional(CONF_CO2_ELECTRICITY, default=DEFAULT_CO2_ELECTRICITY): _number(0, 1500, 1, "g/kWh"),
        # Units of the figures shown: km, L, L/100 km or miles, US gallons, mpg, mi/kWh.
        # The figures typed in this form stay in the units it shows, whatever is picked here.
        vol.Optional(CONF_UNITS, default=units): _UNITS,
    }
    if tuning:
        schema |= {
            vol.Required(CONF_TRIP_GAP): _number(5, 720, 1, "min"),
            vol.Required(CONF_REFUEL_THRESHOLD): _number(0.1, 13, "any", "gal")
            if imperial
            else _number(0.5, 50, 0.1, "L"),
            vol.Required(CONF_CHARGE_THRESHOLD): _number(0.1, 50, 0.1, "kWh"),
        }
    return vol.Schema(schema)


# Lease distances are typed in miles with imperial units (the price per mile), stored in km (per km).
_LEASE_MILE_FACTORS = {
    CONF_LEASE_DISTANCE: KM_PER_MILE,
    CONF_LEASE_START_ODOMETER: KM_PER_MILE,
    CONF_LEASE_EXTRA_PRICE: 1 / KM_PER_MILE,
}
# The three fields that make a lease: all of them or none.
_LEASE_REQUIRED = (CONF_LEASE_START, CONF_LEASE_MONTHS, CONF_LEASE_DISTANCE)


def _lease_schema(currency: str, imperial: bool) -> vol.Schema:
    """The lease mileage allowance; every field optional (no lease when the required three are left empty)."""
    distance = "mi" if imperial else "km"
    return vol.Schema(
        {
            vol.Optional(CONF_LEASE_START): DateSelector(),
            vol.Optional(CONF_LEASE_MONTHS): _number(1, 120, 1, "months"),
            vol.Optional(CONF_LEASE_DISTANCE): _number(1, 1_000_000, 1, distance),
            vol.Optional(CONF_LEASE_START_ODOMETER): _number(0, 1_000_000, 1, distance),
            vol.Optional(CONF_LEASE_EXTRA_PRICE): _number(0, 10, "any", f"{currency}/{distance}"),
        }
    )


def _lease_options(user_input: dict[str, Any], imperial: bool) -> tuple[dict[str, Any], dict[str, str]]:
    """The lease options as stored (km, per km) and the errors: the start, length and allowance go together."""
    values = _clean(user_input, LEASE_KEYS)
    given = [key for key in _LEASE_REQUIRED if key in values]
    if given and len(given) < len(_LEASE_REQUIRED):
        return {}, {"base": "lease_incomplete"}
    if not given:
        return {}, {}
    if CONF_LEASE_MONTHS in values:
        values[CONF_LEASE_MONTHS] = int(values[CONF_LEASE_MONTHS])
    if imperial:
        values = {k: v * _LEASE_MILE_FACTORS[k] if k in _LEASE_MILE_FACTORS else v for k, v in values.items()}
    return values, {}


def _lease_shown(options: dict[str, Any], imperial: bool) -> dict[str, Any]:
    """The stored lease options as typed in the form (miles, per mile with imperial units)."""
    values = {key: options[key] for key in LEASE_KEYS if options.get(key) is not None}
    if not imperial:
        return values
    return {
        k: round(v / _LEASE_MILE_FACTORS[k], 4 if k == CONF_LEASE_EXTRA_PRICE else 0)
        if k in _LEASE_MILE_FACTORS and isinstance(v, int | float)
        else v
        for k, v in values.items()
    }


def _validate_sensors(user_input: dict[str, Any]) -> dict[str, str]:
    """Errors of the sensors step: an energy source is needed, and a level (%) needs the capacity."""
    if not any(user_input.get(key) for key in _ENERGY_SOURCES):
        return {"base": "no_energy_sensor"}
    errors: dict[str, str] = {}
    # A level only feeds the tracking when no quantity sensor is given, and then needs the capacity.
    if (
        user_input.get(CONF_FUEL_LEVEL)
        and not user_input.get(CONF_FUEL_QUANTITY)
        and not user_input.get(CONF_TANK_CAPACITY)
    ):
        errors[CONF_TANK_CAPACITY] = "tank_capacity_required"
    if (
        user_input.get(CONF_BATTERY_LEVEL)
        and not user_input.get(CONF_BATTERY_ENERGY)
        and not user_input.get(CONF_BATTERY_CAPACITY)
    ):
        errors[CONF_BATTERY_CAPACITY] = "battery_capacity_required"
    # Home charges are matched with the battery rises: without a battery, a charger counter means nothing.
    if user_input.get(CONF_CHARGER_ENERGY) and not (
        user_input.get(CONF_BATTERY_ENERGY) or user_input.get(CONF_BATTERY_LEVEL)
    ):
        errors[CONF_CHARGER_ENERGY] = "charger_needs_battery"
    # One sensor is one source: a fuel quantity also picked as the fuel level would be read as a percentage.
    seen: set[str] = set()
    for key in (*SENSOR_KEYS, CONF_CHARGER_ENERGY):
        if (entity_id := user_input.get(key)) and entity_id in seen:
            errors.setdefault(key, "duplicate_sensor")
        elif entity_id:
            seen.add(entity_id)
    return errors


def _clean(user_input: dict[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
    """The given values of `keys`, numbers as float; emptied fields left out."""
    out: dict[str, Any] = {}
    for key in keys:
        value = user_input.get(key)
        if value in (None, ""):
            continue
        out[key] = float(value) if isinstance(value, int | float) else value
    return out


def _tuning(user_input: dict[str, Any]) -> dict[str, Any]:
    return {key: float(user_input.get(key, default)) for key, default in _TUNING}


def _prices(user_input: dict[str, Any], imperial: bool) -> dict[str, Any]:
    """The prices step's options, volumes as stored (the tuning stays out: its defaults are in litres)."""
    return _to_stored(_clean(user_input, _PRICE_KEYS), imperial)


async def _sensors_step(
    flow: VehicleConsumptionConfigFlow | VehicleConsumptionOptionsFlow,
    step_id: str,
    user_input: dict[str, Any] | None,
    defaults: dict[str, Any],
    placeholders: dict[str, str] | None = None,
) -> ConfigFlowResult:
    """The sensors and capacities step, shared by the config and options flows: on to the prices once valid."""
    errors = _validate_sensors(user_input) if user_input is not None else {}
    if user_input is not None and not errors:
        flow._options = _to_stored(
            _clean(user_input, (*SENSOR_KEYS, CONF_TANK_CAPACITY, CONF_BATTERY_CAPACITY, CONF_CHARGER_ENERGY)),
            flow.imperial,
        )
        return await flow.async_step_prices()
    return flow.async_show_form(
        step_id=step_id,
        data_schema=flow.add_suggested_values_to_schema(
            _sensors_schema(flow.imperial), user_input or _to_shown(defaults, flow.imperial)
        ),
        errors=errors,
        description_placeholders=placeholders,
    )


class VehicleConsumptionConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle the config flow."""

    VERSION = 1

    def __init__(self) -> None:
        self._data: dict[str, Any] = {}
        self._options: dict[str, Any] = {}

    @property
    def imperial(self) -> bool:
        """A new vehicle: in gallons with Home Assistant set to US customary units (the units option's default)."""
        return self.hass.config.units is US_CUSTOMARY_SYSTEM

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            device_id: str = user_input[CONF_DEVICE_ID]
            await self.async_set_unique_id(device_id)
            self._abort_if_unique_id_configured()
            device = dr.async_get(self.hass).async_get(device_id)
            default_name = (device.name_by_user or device.name) if device else None
            name = str(user_input.get(CONF_NAME) or default_name or "").strip() or "Vehicle"
            self._data = {CONF_DEVICE_ID: device_id, CONF_NAME: name}
            return await self.async_step_sensors()
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_DEVICE_ID): DeviceSelector(
                        DeviceSelectorConfig(entity=EntityFilterSelectorConfig(domain="sensor"))
                    ),
                    vol.Optional(CONF_NAME): TextSelector(),
                }
            ),
        )

    async def async_step_sensors(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        detected: dict[str, str] = async_detect(self.hass, self._data[CONF_DEVICE_ID]) if user_input is None else {}
        found = len(detected)
        # The home charger is another device: looked for in the whole registry, for a car with a battery only.
        if (CONF_BATTERY_ENERGY in detected or CONF_BATTERY_LEVEL in detected) and (
            charger := async_detect_charger(self.hass)
        ):
            detected[CONF_CHARGER_ENERGY] = charger
        return await _sensors_step(
            self, "sensors", user_input, detected, {"name": self._data[CONF_NAME], "found": str(found)}
        )

    async def async_step_prices(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            options = {**self._options, **_prices(user_input, self.imperial), **_tuning({})}
            return self.async_create_entry(title=self._data[CONF_NAME], data=self._data, options=options)
        units = UNITS_IMPERIAL if self.imperial else UNITS_METRIC
        return self.async_show_form(
            step_id="prices",
            data_schema=_prices_schema(self.hass.config.currency, False, self.imperial, units),
            description_placeholders={"name": self._data[CONF_NAME]},
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return VehicleConsumptionOptionsFlow()


class VehicleConsumptionOptionsFlow(OptionsFlow):
    """Change the sensors and capacities, then the prices and the tuning."""

    def __init__(self) -> None:
        self._options: dict[str, Any] = {}

    @property
    def imperial(self) -> bool:
        """The units the vehicle is shown in: the volumes are typed in them."""
        return self.config_entry.options.get(CONF_UNITS) == UNITS_IMPERIAL

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return await _sensors_step(self, "init", user_input, dict(self.config_entry.options))

    async def async_step_prices(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            tuning = _to_stored(_tuning(user_input), self.imperial)
            self._options = {**self._options, **_prices(user_input, self.imperial), **tuning}
            return await self.async_step_lease()
        current = {**_tuning(dict(self.config_entry.options)), **self.config_entry.options}
        units = str(self.config_entry.options.get(CONF_UNITS, DEFAULT_UNITS))
        return self.async_show_form(
            step_id="prices",
            data_schema=self.add_suggested_values_to_schema(
                _prices_schema(self.hass.config.currency, True, self.imperial, units), _to_shown(current, self.imperial)
            ),
        )

    async def async_step_lease(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The lease mileage allowance, optional: left empty, the vehicle has none (an existing one is removed)."""
        errors: dict[str, str] = {}
        if user_input is not None:
            lease, errors = _lease_options(user_input, self.imperial)
            if not errors:
                return self.async_create_entry(data={**self._options, **lease})
        distance = "mi" if self.imperial else "km"
        return self.async_show_form(
            step_id="lease",
            data_schema=self.add_suggested_values_to_schema(
                _lease_schema(self.hass.config.currency, self.imperial),
                user_input or _lease_shown(dict(self.config_entry.options), self.imperial),
            ),
            errors=errors,
            description_placeholders={"unit": distance},
        )
