"""Offline unit tests. Run: python -m unittest discover -s tests -v"""
import asyncio
from copy import deepcopy
import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest

SPEC = importlib.util.spec_from_file_location("rss_resource", Path(__file__).resolve().parents[1] / "custom_components/rss_ticker/resource.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)
URL = "/rss_ticker_static/rss-feed-ticker-card.js?v=1.3.2"

class Resources:
    def __init__(self, items=()):
        self.disk = deepcopy(list(items))
        self.items = []
        self.loaded = False
        self.created = 0
        self.updated = 0
    async def async_get_info(self):
        if not self.loaded:
            await asyncio.sleep(0)
            self.items = deepcopy(self.disk)
            self.loaded = True
        return {}
    def async_items(self):
        assert self.loaded, "Collection must be loaded before lookup"
        return self.items
    async def async_create_item(self, item):
        assert self.loaded, "Collection must be loaded before write"
        assert item["res_type"] == "module"
        self.created += 1
        self.items.append({"id": f"new{self.created}", "type": item["res_type"], "url": item["url"]})
    async def async_update_item(self, ident, changes):
        assert self.loaded
        self.updated += 1
        item = next(i for i in self.items if i["id"] == ident)
        item.update(url=changes["url"], type=changes["res_type"])

class RegistrationTests(unittest.IsolatedAsyncioTestCase):
    def hass(self, resources, legacy=False):
        manager = {"resources": resources} if legacy else SimpleNamespace(resources=resources)
        return SimpleNamespace(data={"lovelace": manager})
    async def test_fresh_install_preserves_other_resources(self):
        old = {"id":"other", "url":"/local/other.js", "type":"module"}
        r = Resources([old])
        self.assertTrue(await MODULE.async_register_resource(self.hass(r), URL))
        self.assertEqual(r.items[0], old)
        self.assertEqual(r.created, 1)
    async def test_existing_manual_entry_updated_in_place(self):
        r = Resources([{"id":"manual", "url":URL.replace("1.3.2", "1.3.1"), "type":"module"}])
        await MODULE.async_register_resource(self.hass(r), URL)
        self.assertEqual(r.created, 0)
        self.assertEqual(r.items[0]["id"], "manual")
        self.assertEqual(r.items[0]["url"], URL)
    async def test_repeated_registration_no_writes(self):
        r = Resources([{"id":"same", "url":URL, "type":"module"}])
        h = self.hass(r)
        for _ in range(3):
            await MODULE.async_register_resource(h, URL)
        self.assertEqual((r.created,r.updated), (0,0))
    async def test_concurrent_entries_only_create_once(self):
        r = Resources()
        h = self.hass(r)
        await asyncio.gather(*(MODULE.async_register_resource(h, URL) for _ in range(8)))
        self.assertEqual(r.created, 1)
    async def test_yaml_not_written(self):
        r = SimpleNamespace()
        self.assertFalse(await MODULE.async_register_resource(self.hass(r), URL))
    async def test_legacy_manager_shape(self):
        r = Resources()
        await MODULE.async_register_resource(self.hass(r, legacy=True), URL)
        self.assertEqual(r.created, 1)
    async def test_external_same_path_not_modified(self):
        old = {"id":"external", "url":"https://example.org"+URL, "type":"module"}
        r = Resources([old])
        await MODULE.async_register_resource(self.hass(r), URL)
        self.assertEqual(r.items[0], old)
        self.assertEqual(r.created, 1)
    async def test_missing_manager_uses_fallback(self):
        self.assertFalse(await MODULE.async_register_resource(SimpleNamespace(data={}), URL))

if __name__ == "__main__":
    unittest.main()
