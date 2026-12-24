# RSS Ticker v1.3.1 — Searchable icon selection

Default icon and per-source Source icon now use Home Assistant's native searchable icon selector. Open the picker, search, preview, and select. Existing icon choices are preserved.

Clear Source icon to inherit the default. Article prefix must still be set to Home Assistant icon or Icon + source label for icons to appear in the ticker.

After updating, restart Home Assistant and fully refresh your browser/app. No feed, history, or card migration is needed. A text-field fallback with a message remains available if native selector components cannot load.

Validation: 19 offline Python tests and 38 offline JavaScript tests passed. Selector tests use DOM doubles; the real Home Assistant popup, browser layout, and editor lifecycle still need live testing before declaring a stable release.
