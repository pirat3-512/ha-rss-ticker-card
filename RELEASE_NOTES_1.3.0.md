# RSS Ticker v1.3.0 — Article icons

- Choose Bullet, Source label, or Home Assistant icon before each article.
- Optional Icon + source label and None modes.
- Set a default icon and optionally override it per source.
- Icons inherit headline colors and scale with the font size.
- Existing card appearance is preserved until an explicit prefix mode is selected.

After updating, restart Home Assistant and fully refresh your browser/app. Edit the card → Article prefix → Home Assistant icon. Enter an icon name in Default icon or Source icon, for example `mdi:rss` or `mdi:newspaper`. These are text fields, not searchable icon pickers.

Existing feed entries, sensor IDs, and retained history remain compatible.

Passed 19 offline Python tests and 32 offline JavaScript tests. The JavaScript tests include a small DOM double, not a real browser. Live Home Assistant icon rendering, layout, and editor interaction still require testing before declaring a stable release.
