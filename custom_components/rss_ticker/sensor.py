from homeassistant.components.sensor import SensorEntity
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from .const import DOMAIN

async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([RssTickerSensor(hass.data[DOMAIN][entry.entry_id], entry)])

class RssTickerSensor(CoordinatorEntity, SensorEntity):
    _attr_icon = "mdi:rss"
    _attr_native_unit_of_measurement = "headlines"

    def __init__(self, coordinator, entry):
        super().__init__(coordinator)
        self._attr_unique_id = f"{entry.entry_id}_headlines"
        self._attr_name = coordinator.settings["name"]
        self._attr_attribution = "Content provided by the configured RSS/Atom feed"

    @property
    def native_value(self):
        return len((self.coordinator.data or {}).get("titles", []))

    @property
    def extra_state_attributes(self):
        data = self.coordinator.data or {}
        return {"rss_ticker": True, "titles": data.get("titles", []),
                "links": data.get("links", []), "feed_title": data.get("feed_title", ""),
                "last_updated": data.get("last_updated"),
                "update_interval_minutes": self.coordinator.settings["update_interval"],
                "feed_items": data.get("feed_items", 0),
                "retained_items": data.get("retained_items", 0),
                "history_limit": self.coordinator.settings.get("max_items", 25)}
