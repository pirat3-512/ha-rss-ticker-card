# RSS Ticker — custom Home Assistant integration, v1.1.0

This package adds UI-based RSS/Atom feed configuration and a bundled dashboard card with a visual editor. No Feedreader integration, template sensor, mod-card, card-mod, or external JavaScript CDN is required for the new setup.

## Status and testing

Updated release with automatic storage-managed dashboard resource registration; not verified in a running Home Assistant installation. Python source and JSON were checked locally; JavaScript passed Node syntax and limited registration/configuration smoke tests. Home Assistant setup, frontend loading, network fetching, and browser layout still require testing on your system. Keep your working ticker while testing this one.

## Install

1. Extract the ZIP on your computer.
2. Copy the `rss_ticker` folder from `custom_components` into your Home Assistant configuration directory's `custom_components` folder. You should end up with `custom_components/rss_ticker/manifest.json`, not a doubled nested folder.
3. Restart Home Assistant. The integration declares the feedparser dependency; Home Assistant needs access to its package source to install it.
4. Open Settings → Devices & services → Add integration. Search for RSS Ticker.
5. Enter a name, the actual RSS/Atom feed URL, an update interval in minutes, and the number of headlines to remember. History starts with the current feed and fills over time. Defaults: 15 minutes and 25 headlines.
6. The setup checks the feed before saving. One entry represents one feed. Add another RSS Ticker entry for another feed.
7. Refresh the browser after the entry finishes loading. Edit your dashboard → Add card → RSS Ticker.
8. Choose the newly created sensor in the visual editor. Adjust scrolling and appearance, then save the card.

You still have to install the integration and add a card once. Feed settings and card appearance after that do not require YAML. The package does not automatically add a card to any dashboard or modify your existing configuration.

This ZIP can be installed manually and includes HACS custom-integration repository metadata. It has not been published to GitHub, tested through HACS, or accepted into its default catalog. Do not change the category of the existing frontend-only HACS repository to Integration: that repository does not yet contain this new backend.

## Your existing dashboard

The new card deliberately uses a different element name, `custom:rss-feed-ticker-card`, so it will not collide with your existing `custom:rss-ticker-card` script. Leave the old card installed during testing. The integration automatically registers the bundled card as a dashboard resource when its component is set up. Existing manually added resource entries at the same local path are reused and version-updated. Successful feed entries also load the frontend script as a fallback. YAML-managed resource collections are not edited.

The card can use your existing `sensor.alex_jones_network_rss` if it supplies `titles` and `links` arrays. However, the new integration's polling interval controls only the NEW sensor it creates, not your old sensor. Select the new sensor to let this integration handle feed updates. Sensor entity IDs are assigned by Home Assistant and may have suffixes, so use the entity picker rather than assuming an exact ID.

Your current sensor ID is not a feed URL. Enter the actual URL used by your existing feed configuration. Do not enter the normal website homepage unless that URL actually returns RSS/Atom.

Optional migration YAML using the old sensor:

```yaml
type: custom:rss-feed-ticker-card
grid_options:
  columns: full
  rows: auto
entity: sensor.alex_jones_network_rss
titles_attr: titles
links_attr: links
speed: 100
font_size: 20px
background: '#000000'
hover_pause: true
colors:
  - '#00aaff'
  - '#ff3333'
  - '#ffffff'
```

This YAML is only a shortcut for migrating your existing card. The visual editor exposes these options. To use the integration-managed feed instead, pick its sensor afterward in the editor.

## Integration options

Open the RSS Ticker integration entry's Configure/options control to change:

- Feed name.
- RSS or Atom URL (HTTP or HTTPS, without embedded credentials).
- Update interval: 1–1440 minutes. Prefer 15 minutes unless the publisher permits more frequent checks.
- Headlines to remember: 1–100. This is the retained-history limit, not a way to ask the publisher for more articles.

Saving revalidates the feed and reloads that entry. Existing sensor entity IDs are preserved. A name change updates the integration title and entity's supplied name; explicit user entity-name overrides remain controlled by Home Assistant.

## Card visual editor

- RSS sensor (suggestions include both new and existing headline sensors).
- Headline count limit: 0 displays all supplied titles.
- Speed in pixels per second; default 100.
- Pause on mouse hover; focusing a headline with the keyboard also pauses scrolling.
- Headline spacing in pixels.
- Font size and family.
- Background, fallback text color, and a cycling list of headline colors.
- Top/bottom padding.
- Width (100% default).
- Bullet visibility.
- Open links in a new tab or the current tab.
- Attribute names for existing sensors.

Font-size and width values are CSS lengths such as `20px` and `100%`. Colors can be CSS names, hex colors, or other browser-supported CSS color values. Invalid CSS values fall back to browser behavior rather than being validated by the editor.

The ticker uses the original single-strip style: headlines enter from the right, move across the card, leave on the left, and repeat. It is not a gapless duplicated marquee. Unchanged sensor updates do not rebuild the headline strip. New headlines or width changes can restart the scroll.

## Width and Sections dashboards

The new card fills its allocated container and supplies full-width sizing hints for a Sections dashboard. No mod-card wrapper is needed. The dashboard still controls the width of the section itself: set the section width/layout as appropriate for your dashboard. A card cannot force its parent section to span the whole screen. A fixed width is capped by the available container width; it does not intentionally overflow into neighboring sections.

## Automatic card registration and troubleshooting

For standard UI/storage-managed dashboard resources, the integration adds the card resource automatically. It loads the existing collection through its guarded info API before reading or writing it, matches an existing entry by the card's local path, and updates its version in place. Calls are serialized within this integration to prevent its own concurrent setup paths from creating duplicates. Unrelated resources are not edited. Existing duplicate entries are not deleted automatically.

After an upgrade, restart Home Assistant and reload the browser. The already-open browser still needs a refresh to pick up a newly registered resource.

If you manually added the v1.0.0 resource, leave it in place. The update should reuse that entry and change its version to v1.1.0. No need to delete or recreate your feed or cards.

If the card does not appear:

1. Confirm RSS Ticker was discovered and loaded and check its logs for resource-registration errors.
2. Refresh the browser, then try a hard refresh.
3. Confirm Settings → Dashboards → Resources contains `/rss_ticker_static/rss-feed-ticker-card.js?v=1.1.0` with type JavaScript module.
4. Open that path on your Home Assistant server to check that JavaScript is served rather than a 404.
5. Report the Home Assistant version and any `custom_components.rss_ticker` log error.

For YAML-managed resources, this package intentionally does not rewrite configuration files. Successful feed entries retain frontend injection as a fallback; if your dashboard requires an explicit resource, add this to its existing resource configuration:

```yaml
- url: /rss_ticker_static/rss-feed-ticker-card.js?v=1.1.0
  type: module
```

If feed validation fails, confirm the URL returns RSS/Atom rather than an HTML page, login screen, or bot challenge. A browser working at the URL does not guarantee the Home Assistant server can fetch it. This release has no authentication-header, proxy, cookie, or bot-challenge support. TLS certificate verification remains enabled.

## Behavior and limitations

- All viewers of a card share its saved card configuration; this is not a per-user preferences system.
- Polling occurs server-side. More dashboards do not cause extra feed requests, but duplicate feed entries each poll separately.
- Only HTTP/HTTPS links are made clickable; missing or unsafe links display as plain text.
- Headlines are inserted as text, not HTML. Embedded markup from a publisher is not rendered.
- Feed responses are capped at 2 MiB after decompression, with a 25-second request timeout. Titles are capped at 1000 characters each.
- A failed scheduled fetch marks the sensor unavailable; it does not silently present old headlines as fresh.
- Feed attributes contain text and links. Normal recorder/history behavior can store these changes; heavy usage may warrant excluding these sensors from recorder in your own existing configuration. This package does not alter recorder settings.
- Only English integration labels are included.
- No running Home Assistant instance was available in the build environment. Installation and browser compatibility are not certified.

## Files

- `custom_components/rss_ticker/`: integration, sensor, feed fetching, setup/options forms, translations, and bundled frontend.
- `README.md`: installation and migration instructions.
- `VALIDATION.txt`: limited local validation results.

## Rollback

Leave your old card configuration saved until the new setup works. To revert, use the original card again, remove the new RSS Ticker integration entries, remove the new custom component folder, and restart Home Assistant. Remove a manually added frontend resource too if you added one. This package does not modify or remove your old ticker, sensors, or RSS configuration.

## Publishing the repository

Publish the CONTENTS of this ZIP at the repository root, not the ZIP inside another folder. The root must contain `hacs.json`, `README.md`, and `custom_components/rss_ticker/manifest.json` at those exact relative paths. The `tests` folder and `CHANGELOG.md` can also be published.

Use a separate integration repository, for example `ha-rss-ticker`, if you want to keep supporting the existing frontend-only `ha-rss-ticker-card` repository. A repository that was previously a HACS Dashboard/Frontend repository does not become an Integration just by uploading a release ZIP. Existing users of the old card should not be silently switched to a different repository category.

For custom-repository installation, users add the new repository in HACS with type Integration, install RSS Ticker, restart Home Assistant, then add the integration and a dashboard card. Default-catalog acceptance is a separate review process; this package makes no claim of HACS validation or approval. Run the current HACS/Hassfest checks and confirm a clean Home Assistant install before declaring a stable public release. The declared minimum HA version is an implementation target, not a tested compatibility guarantee.

Choose a project license and check rights to any code being redistributed before publishing. No license was assigned on the owner's behalf.

## Persistent headline history (v1.1.0)

The integration retains up to the configured "Headlines to remember" (existing `max_items` setting), even after those articles disappear from a later feed response. Existing choices migrate automatically because the setting key and sensor unique IDs are unchanged. Choose 25, 50, or any integer from 1 to 100 in the integration options.

Example: a feed returns ten articles. With a history limit of 25, the first update has ten headlines. If five new articles appear on the next poll and five old ones leave the feed, the sensor retains fifteen unique headlines. It eventually reaches 25 and then discards the oldest retained entries. No historical articles are invented or retrieved by scraping/pagination.

- Current feed order comes first, followed by previously retained articles no longer present. The publisher's order is respected, not independently sorted by publication dates.
- Deduplication uses the feed ID/GUID with a link/title fallback and also avoids repeated nonempty links. Items with the same identity use the current feed's title and link.
- Per-entry history is saved using Home Assistant's storage helper and reloaded before the first fetch after restart. Files are managed by the integration: do not hand-edit `.storage`.
- The first installation of this feature cannot recover older articles that were never fetched. Articles that appear and disappear between polls may also be missed.
- Only content changes trigger a history write. This is separate from Home Assistant's recorder/history database.
- A successful empty feed preserves already collected history. Request/parsing failures still mark the sensor unavailable; cached history is not shown as a fresh successful fetch. Startup still requires a successful initial fetch before setup completes.
- Changing the feed URL starts a separate empty history in memory, replacing the persisted contents after a successful fetch. Reloading the same entry or restarting with the same URL retains history.
- Lowering the limit trims retained history; raising it again cannot recover already discarded entries unless they reappear in the feed. A successful fetch persists the new trimmed history.
- Deleting the integration entry removes that entry's saved history. Reloading does not.
- If a storage write fails, fetched headlines are still shown, but persistence is only best-effort until a later save succeeds; errors are logged.
- Attributes `feed_items`, `retained_items`, and `history_limit` distinguish the latest parsed response size (up to 100), the saved rolling list size, and the configured capacity.
- The card's separate headline limit can hide retained headlines. Set it to 0 to show every headline supplied by the sensor.

Offline history tests cover rollover, retention bounds, repeated feeds, edited titles, duplicate links, JSON restoration, feed URL changes, empty feeds, and invalid stored data. They do not execute Home Assistant's actual storage helper or a live restart.
