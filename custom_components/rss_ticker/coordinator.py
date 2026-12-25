import asyncio
import logging
from datetime import timedelta
from urllib.parse import urljoin, urlsplit
import aiohttp
import feedparser
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util
from .const import DEFAULT_INTERVAL, DEFAULT_LIMIT, DOMAIN
from .history import merge_items, restore_items, decode_text

_LOGGER = logging.getLogger(__name__)
MAX_BYTES = 2 * 1024 * 1024

class InvalidFeed(Exception):
    pass

def clean_url(value, base=""):
    value = urljoin(base, str(value or "").strip())
    try:
        parsed = urlsplit(value)
        if parsed.scheme in ("http", "https") and parsed.hostname and not parsed.username and not parsed.password:
            return value
    except ValueError:
        pass
    return ""

def parse_feed(payload, base_url, limit):
    parsed = feedparser.parse(payload)
    if not parsed.get("version"):
        raise InvalidFeed("The URL did not return a recognized RSS or Atom feed")
    items = []
    for item in parsed.get("entries", []):
        title = str(item.get("title", "")).strip()
        if not title:
            continue
        link = clean_url(item.get("link"), base_url)
        items.append({"id": str(item.get("id") or link or title)[:4096],
                      "title": title[:1000], "link": link})
        if len(items) >= limit:
            break
    items = merge_items(items, [], limit)
    return {"items": items, "titles": [x["title"] for x in items],
            "links": [x["link"] for x in items],
            "feed_title": decode_text(parsed.get("feed", {}).get("title", "RSS feed"))[:255]}

async def fetch_feed(hass, url, limit):
    if not clean_url(url):
        raise InvalidFeed("Use an http or https feed URL without embedded credentials")
    session = async_get_clientsession(hass)
    async with session.get(url, timeout=aiohttp.ClientTimeout(total=25),
                           headers={"User-Agent": "HomeAssistant-RSS-Ticker/1.1", "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*"}) as response:
        response.raise_for_status()
        payload = bytearray()
        async for chunk in response.content.iter_chunked(65536):
            payload.extend(chunk)
            if len(payload) > MAX_BYTES:
                raise InvalidFeed("Feed exceeds the 2 MiB response limit")
        return await hass.async_add_executor_job(parse_feed, bytes(payload), str(response.url), limit)

class RssCoordinator(DataUpdateCoordinator):
    def __init__(self, hass, entry):
        self.settings = {**entry.data, **entry.options}
        self._history = []
        self._stored = None
        self._store = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}.history")
        super().__init__(hass, _LOGGER, name=f"{DOMAIN}: {self.settings['name']}",
                         update_interval=timedelta(minutes=self.settings.get("update_interval", DEFAULT_INTERVAL)))

    async def async_load_history(self):
        try:
            self._stored = await self._store.async_load()
        except Exception:
            _LOGGER.exception("Unable to load RSS headline history; starting with the next feed response")
            self._stored = None
        self._history = restore_items(self._stored, self.settings["url"], self.settings.get("max_items", DEFAULT_LIMIT))

    async def _async_update_data(self):
        try:
            # Read up to 100 current headlines before applying the retained-history limit.
            data = await fetch_feed(self.hass, self.settings["url"], 100)
        except (aiohttp.ClientError, asyncio.TimeoutError, InvalidFeed) as err:
            raise UpdateFailed(f"RSS update failed: {err}") from err
        feed_count = len(data["items"])
        self._history = merge_items(data["items"], self._history,
                                    self.settings.get("max_items", DEFAULT_LIMIT))
        payload = {"url": self.settings["url"], "items": self._history}
        if payload != self._stored:
            try:
                await self._store.async_save(payload)
            except Exception:
                _LOGGER.exception("Unable to save RSS headline history; it is retained in memory only")
            else:
                self._stored = payload
        data["titles"] = [x["title"] for x in self._history]
        data["links"] = [x["link"] for x in self._history]
        data.pop("items", None)
        data["feed_items"] = feed_count
        data["retained_items"] = len(self._history)
        data["last_updated"] = dt_util.utcnow().isoformat()
        return data
