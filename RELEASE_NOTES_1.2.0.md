# RSS Ticker v1.2.0 — Multiple sources on one ticker

## New
- Add multiple RSS feed sensors to a single ticker using the visual editor.
- Alternate headlines between sources or display sources in groups.
- Optional source labels and individual source colors.
- Optional duplicate-link filtering across feeds.
- Per-source and total card-level headline limits.
- Keep working feeds scrolling if another selected source is unavailable.

## Compatibility
Existing single-feed cards still work. Each feed keeps its own update interval and persisted headline history. Source selectors use sensor-ID text inputs with suggestions.

## Update
Install the new integration files, restart Home Assistant, then fully refresh your browser or close and reopen the Home Assistant app. Edit the card and use Add source. Configure additional feed URLs as separate RSS Ticker integration entries first.

## Testing
Passed 19 Python offline tests plus 19 Node frontend tests and syntax checks. Frontend tests exercise source combination, compatibility, duplicate filtering, limits, and registration without a browser. Live Home Assistant/browser/Marketplace validation remains pending. Test on a real installation before calling this release stable.
