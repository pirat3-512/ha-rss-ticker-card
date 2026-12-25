# Changelog

## 1.3.2

- Decode HTML named, decimal, and hexadecimal entities in feed headlines.
- Handle commonly double-encoded publisher punctuation.
- Repair retained headlines while loading/merging history without clearing it.
- Normalize feed titles while keeping URLs unchanged.
- Continue rendering headlines as plain text, never publisher HTML.
- Add six entity-decoding regression tests.


## 1.3.1

- Replace default and per-source icon text fields with native Home Assistant searchable icon selectors.
- Preserve existing icon names and optional per-source inheritance.
- Load selector components through Home Assistant card helpers with an explanatory text fallback.
- Propagate hass and handle selection/clear events without redundant config writes.
- Add six mocked selector regression tests.


## 1.3.0

- Add Article prefix options for Bullet, Source label, Home Assistant icon, Icon + source label, and None.
- Add default and per-source MDI icon name fields to the visual editor.
- Render actual ha-icon elements inheriting headline color and font-relative sizing.
- Preserve old bullet/label settings when no explicit prefix mode is selected.
- Add 13 prefix/icon regression tests including mocked DOM construction.


## 1.2.0

- Combine multiple RSS sensors on one ticker.
- Add source rows in the visual editor with sensor suggestions, optional labels/colors, reordering, and removal.
- Alternate sources or group headlines by source.
- Add shared total and per-source headline caps.
- Optionally hide repeated links across feeds and show source labels.
- Skip failed sources while continuing to display healthy feeds.
- Keep legacy single-entity cards and independent per-feed histories compatible.
- Add 19 offline frontend tests.


## 1.1.0

- Persist a bounded per-feed headline history using Home Assistant storage.
- Keep previously observed articles after they disappear from the latest feed.
- Reuse the existing max_items setting as "Headlines to remember" (1–100).
- Deduplicate feed IDs and links; prefer current feed metadata.
- Restore history on reload/restart; reset when the feed URL changes.
- Remove persisted history when the integration entry is deleted.
- Expose latest-response and retained-headline counts as sensor attributes.
- Add 11 offline history regression tests.


## 1.0.1

- Register the bundled card automatically in storage-managed Lovelace resources.
- Ensure existing resources are loaded before lookup or writes.
- Reuse and version-update an existing manual resource without changing its ID.
- Serialize registration calls within this integration.
- Do not modify unrelated resources or rewrite YAML-managed configuration.
- Declare Lovelace as a dependency so its resource manager is available at setup.
- Retain frontend injection for successful feed entries as a fallback.
- Add offline resource-registration regression tests and HACS custom-repository metadata.
- Document repository publishing and migration separately from HACS default-catalog approval.
