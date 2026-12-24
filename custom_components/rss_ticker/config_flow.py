import asyncio
import logging
import aiohttp
import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector
from .const import DOMAIN, DEFAULT_INTERVAL, DEFAULT_LIMIT
from .coordinator import fetch_feed, InvalidFeed

_LOGGER = logging.getLogger(__name__)

def schema(values):
    return vol.Schema({
        vol.Required("name", default=values.get("name", "RSS Ticker")): selector.TextSelector(),
        vol.Required("url", default=values.get("url", "")): selector.TextSelector(),
        vol.Required("update_interval", default=values.get("update_interval", DEFAULT_INTERVAL)):
            vol.All(vol.Coerce(int), vol.Range(min=1, max=1440)),
        vol.Required("max_items", default=values.get("max_items", DEFAULT_LIMIT)):
            vol.All(vol.Coerce(int), vol.Range(min=1, max=100)),
    })

async def validate(hass, values):
    try:
        await fetch_feed(hass, values["url"].strip(), values["max_items"])
    except InvalidFeed:
        return {"base": "invalid_feed"}
    except (aiohttp.ClientError, asyncio.TimeoutError):
        return {"base": "cannot_connect"}
    except Exception:
        _LOGGER.exception("Unexpected RSS validation error")
        return {"base": "unknown"}
    return {}

class RssTickerConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return RssTickerOptionsFlow()

    async def async_step_user(self, user_input=None):
        errors = {}
        if user_input is not None:
            user_input = {**user_input, "url": user_input["url"].strip()}
            errors = await validate(self.hass, user_input)
            if not errors:
                return self.async_create_entry(title=user_input["name"], data=user_input)
        return self.async_show_form(step_id="user", data_schema=schema(user_input or {}), errors=errors)

class RssTickerOptionsFlow(config_entries.OptionsFlow):
    async def async_step_init(self, user_input=None):
        errors = {}
        if user_input is not None:
            user_input = {**user_input, "url": user_input["url"].strip()}
            errors = await validate(self.hass, user_input)
            if not errors:
                self.hass.config_entries.async_update_entry(self.config_entry, title=user_input["name"])
                return self.async_create_entry(title="", data=user_input)
        values = user_input if user_input is not None else {**self.config_entry.data, **self.config_entry.options}
        return self.async_show_form(step_id="init", data_schema=schema(values), errors=errors)
