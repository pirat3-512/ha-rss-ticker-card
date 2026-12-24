"""Register the bundled card without replacing unrelated dashboard resources."""
import asyncio
import logging
from urllib.parse import urlsplit

_LOGGER = logging.getLogger(__name__)
_LOCK_KEY = "rss_ticker_resource_lock"

async def async_register_resource(hass, url):
    """Return True for storage-managed resources; never edit YAML resources."""
    lock = hass.data.setdefault(_LOCK_KEY, asyncio.Lock())
    async with lock:
        lovelace = hass.data.get("lovelace")
        resources = (lovelace.get("resources") if isinstance(lovelace, dict)
                     else getattr(lovelace, "resources", None))
        if resources is None or not callable(getattr(resources, "async_create_item", None)):
            _LOGGER.info("Dashboard resources are not storage-managed; using frontend script loading")
            return False
        # This guarded API loads existing resources before async_items is read.
        await resources.async_get_info()
        path = urlsplit(url).path
        matches = [item for item in resources.async_items()
                   if urlsplit(item.get("url", "")).path == path
                   and not urlsplit(item.get("url", "")).netloc]
        if matches:
            # Keep the existing ID, including an entry added manually by the user.
            for item in matches:
                if item.get("url") != url or item.get("type", item.get("res_type")) != "module":
                    await resources.async_update_item(item["id"], {"url": url, "res_type": "module"})
            return True
        await resources.async_create_item({"url": url, "res_type": "module"})
        _LOGGER.info("Registered RSS Ticker dashboard card resource")
        return True
