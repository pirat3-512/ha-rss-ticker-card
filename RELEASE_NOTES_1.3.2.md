# RSS Ticker v1.3.2 — Fix encoded headline punctuation

Fixes articles displaying text such as `Trump&#8217;s &#8220;Made in China&#8221;` instead of readable quotation marks and apostrophes.

- Decode named and numeric HTML character references in RSS Ticker-managed headlines.
- Handle common double-encoded text.
- Repair existing saved headlines on load without deleting history.
- Keep headline rendering as plain text, not executable HTML.

Update the integration files, restart Home Assistant, then refresh your browser/app. Corrections appear after a successful initial feed refresh. No feed or card recreation is required.

Passed 25 offline Python tests and 38 offline JavaScript tests. Real Home Assistant storage/startup and browser rendering still need a live check. Third-party sensors are not modified by this backend fix.
