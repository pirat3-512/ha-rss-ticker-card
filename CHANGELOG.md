# Changelog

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
