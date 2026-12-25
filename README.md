# RSS Ticker — custom Home Assistant integration, v1.3.2

This package adds UI-based RSS/Atom feed configuration and a bundled dashboard card with a visual editor. No Feedreader integration, template sensor, mod-card, card-mod, or external JavaScript CDN is required for the new setup.

## Headline character decoding fix (v1.3.2)

Headlines fetched by RSS Ticker now decode HTML character references such as `&#8217;`, `&#8220;`, `&amp;`, and `&quot;`. Numeric decimal/hexadecimal and named entities are supported. Two decoding passes per normalization handle common double-encoded publisher text.

Saved history is normalized on load as well, so previously retained headlines are repaired without clearing the cache. Newly fetched records are normalized when merged. Current plain-Unicode punctuation remains unchanged. Feed titles are normalized too. Links/URLs and user-entered source labels are not run through this text decoder.

The card continues to insert titles via `textContent`: decoded angle brackets are still displayed as text, not turned into active HTML. This does not strip publisher markup; it simply ensures character references are displayed correctly.

Restart Home Assistant after upgrading and refresh the browser/app. Corrected titles appear after the integration's initial successful refresh. There is no need to delete feeds, cards, or retained history.

This backend fix applies to RSS Ticker-managed sensors. If the card reads a third-party/legacy sensor instead, that source still controls the title strings it supplies.


## Searchable icon selection (v1.3.1)

Default icon and each source's Source icon now use Home Assistant's native icon selector with search and icon previews, rather than a plain icon-name input. Open the field/picker and search for an icon, then select it. Exact search popup presentation depends on your Home Assistant frontend and screen size.

- Saved `mdi:...` values are unchanged and need no migration.
- Clear a source's icon to inherit Default icon; clear Default icon to use `mdi:rss`.
- The editor propagates the current Home Assistant state to the native selectors and saves their `value-changed` events without resetting the editor after each selection.
- The editor attempts to load native selector support through Home Assistant's card helpers. If unavailable, it displays an explanatory text fallback rather than leaving an inert/blank field.
- Source sensor fields remain text inputs with suggestions; this change concerns icons only.
- Restart Home Assistant and fully refresh the browser/app after upgrading to load the updated editor.
- The new selector lifecycle and event behavior have offline mocked tests, but real native popup rendering still needs a live Home Assistant test.


## Article-prefix icons (v1.3.0)

Edit the card and choose **Article prefix**:

1. Bullet
2. Source label
3. Home Assistant icon
4. Icon + source label
5. None
6. Keep existing bullet / label settings (compatibility mode)

Choose Home Assistant icon to replace the bullet and label with an icon. Set Default icon to a name such as `mdi:rss` or `mdi:newspaper`. Every source row now includes an optional Source icon field; its value overrides the default for that source. Blank defaults fall back to `mdi:rss`.

Icons are real Home Assistant `ha-icon` elements, not printed strings or emoji. They inherit the headline color and scale with its font size. The source name and headline remain text, never interpreted as HTML. Missing/unsupported icon names may render blank: use an icon available in your installed Home Assistant version.

As of v1.3.1, Default icon and Source icon use Home Assistant's searchable icon selector. Open the selector, search by name, and choose an icon. If native selector loading is unavailable on the installed frontend, the control shows an explanatory text-input fallback. No external icon service/CDN is required by this card.

For backward compatibility, configurations with no `prefix_mode` use Keep existing bullet / label settings. The old Show bullet and Show source switches still work in that mode only. Selecting Bullet, Source label, Icon, Icon + source label, or None explicitly overrides both old switches; it does not add a second prefix.

Example settings (also available in the visual editor):

```yaml
prefix_mode: icon
default_icon: mdi:rss
entities:
  - entity: sensor.first_feed
    name: First source
    icon: mdi:newspaper
  - entity: sensor.second_feed
    name: Second source
    icon: mdi:radio-tower
```

Restart Home Assistant and fully refresh your browser/app after upgrading so the new JavaScript and editor are loaded. Your feed entries and history do not need to be recreated.


## Multiple sources on one ticker (v1.2.0)

1. Configure each feed as its own RSS Ticker integration entry (Settings → Devices & services → Add integration → RSS Ticker).
2. Edit a ticker card. Under Feed sources, click Add source and choose or type each feed sensor from the suggestions.
3. Set optional labels and colors for each source. Add, remove, or move sources using the source-row buttons.
4. Choose Alternate sources or Group by source. Enable Show source name to prefix headlines with labels.
5. Choose Cycle colors for each headline or Use one color per source. Per-source color overrides only apply in the latter mode.

No YAML is required. Each feed retains its own polling interval and persistent-history capacity. Combining sensors in the card does not trigger extra polling or combine their saved backend histories.

- Alternate mode: A1, B1, C1, A2, B2, C2, etc. Shorter or empty sources are skipped when exhausted.
- Grouped mode: all A headlines, then all B, then all C, respecting configured source order.
- Optional source labels default to enabled for configurations with multiple sources, unless explicitly set otherwise. When editing an existing single-feed card, the editor preserves its no-label default as an explicit setting; enable the label checkbox after adding sources if desired.
- Source labels fall back to the sensor's friendly name, then feed title, then entity ID.
- Set Maximum headlines per source to 0 for no card-level per-source cap. Set Total headlines to display to 0 for no combined card-level cap. Feed retention is still capped by each integration's history setting.
- Total limit is applied AFTER combining and duplicate filtering. Grouped mode with a low total limit can omit later sources; alternate mode is the better choice for a balanced limited ticker.
- Duplicate filtering is on by default and compares exact normalized HTTP/HTTPS links. Linkless headlines use exact title matching instead. The first occurrence wins, including its source label/color. Tracking-query variations are not treated as identical links. Disable the option if every source's version should appear.
- One unavailable, missing, or malformed source does not hide headlines from working sources. Warnings are placed on the ticker's hover tooltip; if there are no usable headlines, a status message is displayed instead. Hover tooltips are not a persistent mobile warning interface.
- Current single-feed `entity:` configurations remain supported. An explicit `entities:` array takes precedence, including an empty array. Duplicate source entity IDs are ignored by the renderer.
- Per-source attribute-name overrides are supported in YAML; the visual editor still exposes shared default attribute names.
- Feed-source selection uses text inputs with a suggestion list, not Home Assistant's native entity-selector component. Sensor IDs can always be entered manually if the browser does not display suggestions.

Optional YAML example (replace the illustrative sensor IDs with your own):

```yaml
type: custom:rss-feed-ticker-card
grid_options:
  columns: full
  rows: auto
entities:
  - entity: sensor.first_feed
    name: First source
    color: '#00aaff'
  - entity: sensor.second_feed
    name: Second source
    color: '#ff3333'
mix_mode: alternate
show_source: true
color_mode: source
deduplicate: true
source_limit: 0
max_items: 0
speed: 100
```

Upgrade: replace the integration folder, restart Home Assistant, then fully reload your browser/app before opening the card editor. No integration-entry, sensor-ID, or history migration is needed. The registered resource version is now 1.3.2. Existing open pages do not hot-replace a registered custom element: do a complete page reload.


## Status and testing

Updated release with multiple-source ticker support, persistent history, and automatic storage-managed dashboard resource registration; not verified in a running Home Assistant installation. Python source and JSON were checked locally; JavaScript passed Node syntax and limited registration/configuration smoke tests. Home Assistant setup, frontend loading, network fetching, and browser layout still require testing on your system. Keep your working ticker while testing this one.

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

If you manually added the v1.0.0 resource, leave it in place. The update should reuse that entry and change its version to v1.3.2. No need to delete or recreate your feed or cards.

If the card does not appear:

1. Confirm RSS Ticker was discovered and loaded and check its logs for resource-registration errors.
2. Refresh the browser, then try a hard refresh.
3. Confirm Settings → Dashboards → Resources contains `/rss_ticker_static/rss-feed-ticker-card.js?v=1.3.2` with type JavaScript module.
4. Open that path on your Home Assistant server to check that JavaScript is served rather than a 404.
5. Report the Home Assistant version and any `custom_components.rss_ticker` log error.

For YAML-managed resources, this package intentionally does not rewrite configuration files. Successful feed entries retain frontend injection as a fallback; if your dashboard requires an explicit resource, add this to its existing resource configuration:

```yaml
- url: /rss_ticker_static/rss-feed-ticker-card.js?v=1.3.2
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
