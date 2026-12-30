"""Vehicle Consumption: fuel and energy consumption, trips and costs of a vehicle, and the bundled Lovelace card."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import voluptuous as vol
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, Platform
from homeassistant.core import (
    CoreState,
    Event,
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import ServiceValidationError, Unauthorized, UnknownUser
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_register_admin_service
from homeassistant.helpers.typing import ConfigType

from .const import (
    ATTR_CONFIG_ENTRY_ID,
    ATTR_COST,
    ATTR_DAYS,
    ATTR_ENERGY,
    ATTR_INTERVAL,
    ATTR_LITERS,
    ATTR_ODOMETER,
    ATTR_PATH,
    ATTR_PRICE,
    CARD_URL,
    CONF_NAME,
    DEFAULT_HISTORY_DAYS,
    DOMAIN,
    MAX_HISTORY_DAYS,
    SERVICE_ADD_CHARGE,
    SERVICE_ADD_REFUEL,
    SERVICE_EXPORT,
    SERVICE_IMPORT_HISTORY,
    SERVICE_LOG_SERVICE,
    SERVICE_RESET_STATISTICS,
    VERSION,
)
from .export import async_export
from .tracker import ENERGY, FUEL, ConsumptionTracker

_LOGGER = logging.getLogger(__name__)

PLATFORMS = [Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type VehicleConsumptionConfigEntry = ConfigEntry[ConsumptionTracker]

_AMOUNT = vol.All(vol.Coerce(float), vol.Range(min=0, min_included=False))
_POSITIVE = vol.All(vol.Coerce(float), vol.Range(min=0))
_ENTRY_SCHEMA = vol.Schema({vol.Required(ATTR_CONFIG_ENTRY_ID): cv.string})
_IMPORT_SCHEMA = _ENTRY_SCHEMA.extend(
    {
        vol.Optional(ATTR_DAYS, default=DEFAULT_HISTORY_DAYS): vol.All(
            vol.Coerce(float), vol.Range(min=1, max=MAX_HISTORY_DAYS)
        )
    }
)


def _event_schema(amount_key: str) -> vol.Schema:
    return _ENTRY_SCHEMA.extend(
        {
            vol.Required(amount_key): _AMOUNT,
            vol.Optional(ATTR_COST): _POSITIVE,
            vol.Optional(ATTR_PRICE): _POSITIVE,
            vol.Optional(ATTR_ODOMETER): _POSITIVE,
        }
    )


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the card, load it on every dashboard and register the actions."""
    # The release splits the card translations into <file>.i18n.<lang>.js files (scripts/split-frontend.mjs):
    # served next to the card, which fetches the one it needs. A git checkout has none.
    languages = await hass.async_add_executor_job(_language_files, Path(__file__).parent / "frontend")
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(CARD_URL, str(Path(__file__).parent / "frontend" / "vehicle-consumption-card.js"), True),
            *(
                StaticPathConfig(
                    f"{CARD_URL.rsplit('/', 1)[0]}/{name}", str(Path(__file__).parent / "frontend" / name), True
                )
                for name in languages
            ),
        ]
    )

    async def _register(_: Event | None = None) -> None:
        if not await _async_register_resource(hass):
            # Dashboard resources in YAML mode: load the card on every page instead
            add_extra_js_url(hass, f"{CARD_URL}?v={VERSION}")

    if hass.state is CoreState.running:
        await _register()
    else:
        hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, _register)

    def tracker(call: ServiceCall) -> ConsumptionTracker:
        entry_id = call.data[ATTR_CONFIG_ENTRY_ID]
        entry = hass.config_entries.async_get_entry(entry_id)
        if entry is None or entry.domain != DOMAIN:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="entry_not_found",
                translation_placeholders={"entry_id": entry_id},
            )
        if entry.state is not ConfigEntryState.LOADED:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="not_loaded", translation_placeholders={"name": entry.title}
            )
        return entry.runtime_data

    def add_event(kind: str, amount_key: str) -> Any:
        async def handler(call: ServiceCall) -> None:
            tracker(call).async_add_event(
                kind,
                call.data[amount_key],
                cost=call.data.get(ATTR_COST),
                price=call.data.get(ATTR_PRICE),
                odometer=call.data.get(ATTR_ODOMETER),
            )

        return handler

    async def reset(call: ServiceCall) -> None:
        tracker(call).async_reset()

    hass.services.async_register(DOMAIN, SERVICE_ADD_REFUEL, add_event(FUEL, ATTR_LITERS), _event_schema(ATTR_LITERS))
    hass.services.async_register(DOMAIN, SERVICE_ADD_CHARGE, add_event(ENERGY, ATTR_ENERGY), _event_schema(ATTR_ENERGY))

    async def import_history(call: ServiceCall) -> None:
        if not await tracker(call).async_import_history(call.data[ATTR_DAYS]):
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_recorder")

    async def log_service(call: ServiceCall) -> None:
        tracker(call).async_log_service(call.data.get(ATTR_ODOMETER), call.data.get(ATTR_INTERVAL))

    # Logged from a dashboard like a refuel: open to every user.
    hass.services.async_register(
        DOMAIN,
        SERVICE_LOG_SERVICE,
        log_service,
        _ENTRY_SCHEMA.extend({vol.Optional(ATTR_ODOMETER): _POSITIVE, vol.Optional(ATTR_INTERVAL): _POSITIVE}),
    )

    async def export(call: ServiceCall) -> ServiceResponse:
        # Admin only, as async_register_admin_service does (it takes no supports_response before 2025.1).
        if call.context.user_id:
            user = await hass.auth.async_get_user(call.context.user_id)
            if user is None:
                raise UnknownUser(context=call.context)
            if not user.is_admin:
                raise Unauthorized(context=call.context)
        return await async_export(hass, tracker(call), call.data.get(ATTR_PATH))

    hass.services.async_register(
        DOMAIN,
        SERVICE_EXPORT,
        export,
        schema=_ENTRY_SCHEMA.extend({vol.Optional(ATTR_PATH): cv.string}),
        supports_response=SupportsResponse.OPTIONAL,
    )

    # Destructive or heavy: admins only. Refuels and charges stay open, logged from dashboards by any user.
    async_register_admin_service(hass, DOMAIN, SERVICE_RESET_STATISTICS, reset, _ENTRY_SCHEMA)
    async_register_admin_service(hass, DOMAIN, SERVICE_IMPORT_HISTORY, import_history, _IMPORT_SCHEMA)
    return True


def _storage_resources(hass: HomeAssistant) -> Any | None:
    """Return the dashboard resources collection when it is editable from the UI.

    hass.data["lovelace"] is a dict before 2025.2, then a dataclass whose `mode` field became `resource_mode` in 2026.2.
    """
    lovelace = hass.data.get("lovelace")
    if isinstance(lovelace, dict):
        mode, resources = lovelace.get("resource_mode", lovelace.get("mode")), lovelace.get("resources")
    else:
        mode = getattr(lovelace, "resource_mode", getattr(lovelace, "mode", None))
        resources = getattr(lovelace, "resources", None)
    return resources if mode == "storage" else None


async def _async_register_resource(hass: HomeAssistant) -> bool:
    """Add or update the card in Settings → Dashboards → Resources."""
    resources = _storage_resources(hass)
    if resources is None:
        return False
    url = f"{CARD_URL}?v={VERSION}"
    try:
        await resources.async_get_info()  # loads the collection from storage
        existing = [item for item in resources.async_items() if item.get("url", "").split("?")[0] == CARD_URL]
        if not existing:
            await resources.async_create_item({"res_type": "module", "url": url})
            return True
        if existing[0]["url"] != url:
            await resources.async_update_item(existing[0]["id"], {"res_type": "module", "url": url})
        for duplicate in existing[1:]:
            await resources.async_delete_item(duplicate["id"])
    except Exception:  # noqa: BLE001 - never block the integration on the card
        _LOGGER.exception("Could not register the Vehicle Consumption card as a dashboard resource")
        return False
    return True


async def async_setup_entry(hass: HomeAssistant, entry: VehicleConsumptionConfigEntry) -> bool:
    tracker = ConsumptionTracker(hass, entry.entry_id, entry.data.get(CONF_NAME) or entry.title, dict(entry.options))
    if hass.state is CoreState.running:
        # async_setup runs once per start: after the last entry was removed (which drops the card resource)
        # and one added again, the resource has to come back without a restart.
        await _async_register_resource(hass)
    await tracker.async_load()
    entry.runtime_data = tracker
    entry.async_on_unload(tracker.async_listen())
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    # At every start and reload: the first time, what the sensors recorded before the integration was there (trips,
    # refuels…); then only the days of the last year the tracking does not cover yet, the tracked ones untouched.
    entry.async_create_background_task(hass, _async_import(hass, tracker), f"{DOMAIN} history import")
    return True


async def _async_import(hass: HomeAssistant, tracker: ConsumptionTracker) -> None:
    """Read the recorder's history once it is up; a failure leaves the live tracking as it is."""
    if hass.state is not CoreState.running:
        started = hass.loop.create_future()

        @callback
        def on_started(_: Event) -> None:
            # In the event loop: a future is not to be ended from another thread
            if not started.done():
                started.set_result(None)

        unsub = hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, on_started)
        try:
            await started
        finally:
            if not started.done():
                unsub()
    tracker.async_choose_fuel_price()
    try:
        if tracker.history_imported:
            await tracker.async_backfill_history()
        else:
            await tracker.async_import_history()
        await tracker.async_reprice_fuel()
    except Exception:  # noqa: BLE001 - the history is a bonus, never a reason to stop tracking
        _LOGGER.exception("Could not import the history of %s", tracker.name)


async def async_unload_entry(hass: HomeAssistant, entry: VehicleConsumptionConfigEntry) -> bool:
    await entry.runtime_data.async_save()
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def async_remove_entry(hass: HomeAssistant, entry: VehicleConsumptionConfigEntry) -> None:
    """Drop the stored statistics; with the last vehicle gone, the card resource too."""
    # A vehicle added again starts afresh, not from the figures of the removed entry.
    await ConsumptionTracker(hass, entry.entry_id, entry.title, {}).async_remove()
    if any(e.entry_id != entry.entry_id for e in hass.config_entries.async_entries(DOMAIN)):
        return
    if (resources := _storage_resources(hass)) is None:
        return
    for item in list(resources.async_items()):
        if item.get("url", "").split("?")[0] == CARD_URL:
            await resources.async_delete_item(item["id"])


async def _async_reload(hass: HomeAssistant, entry: VehicleConsumptionConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


def _language_files(frontend: Path) -> list[str]:
    """The translation files the release split out of the frontend files, if any."""
    return sorted(p.name for p in frontend.glob("*.i18n.*.js"))
