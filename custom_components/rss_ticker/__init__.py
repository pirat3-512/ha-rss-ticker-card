import logging
from pathlib import Path
from homeassistant.components.frontend import add_extra_js_url, remove_extra_js_url
from homeassistant.components.http import StaticPathConfig
from .const import DOMAIN, PLATFORMS, SCRIPT_URL, STATIC_URL
from .coordinator import RssCoordinator
from .resource import async_register_resource

_LOGGER = logging.getLogger(__name__)

async def async_setup(hass, config):
    await hass.http.async_register_static_paths([
        StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "frontend"), False)
    ])
    hass.data.setdefault(DOMAIN, {})
    await _register_card(hass)
    return True

async def async_setup_entry(hass, entry):
    await _register_card(hass)
    coordinator = RssCoordinator(hass, entry)
    await coordinator.async_load_history()
    await coordinator.async_config_entry_first_refresh()
    if not hass.data[DOMAIN]:
        add_extra_js_url(hass, SCRIPT_URL)
    hass.data[DOMAIN][entry.entry_id] = coordinator
    try:
        await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    except Exception:
        hass.data[DOMAIN].pop(entry.entry_id, None)
        if not hass.data[DOMAIN]:
            remove_extra_js_url(hass, SCRIPT_URL)
        raise
    entry.async_on_unload(entry.add_update_listener(_reload))
    return True

async def _reload(hass, entry):
    await hass.config_entries.async_reload(entry.entry_id)

async def async_unload_entry(hass, entry):
    if await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        hass.data[DOMAIN].pop(entry.entry_id, None)
        if not hass.data[DOMAIN]:
            remove_extra_js_url(hass, SCRIPT_URL)
        return True
    return False

async def _register_card(hass):
    try:
        await async_register_resource(hass, SCRIPT_URL)
    except Exception:
        _LOGGER.exception("Automatic dashboard resource registration failed; frontend loading remains available")

async def async_remove_entry(hass, entry):
    """Remove only this deleted integration entry's persisted headline history."""
    from homeassistant.helpers.storage import Store
    await Store(hass, 1, f"{DOMAIN}.{entry.entry_id}.history").async_remove()
