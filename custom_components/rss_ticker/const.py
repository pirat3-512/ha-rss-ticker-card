DOMAIN = "rss_ticker"
VERSION = "1.3.2"
PLATFORMS = ["sensor"]
DEFAULT_INTERVAL = 15
DEFAULT_LIMIT = 25
STATIC_URL = "/rss_ticker_static"
SCRIPT_URL = f"{STATIC_URL}/rss-feed-ticker-card.js?v={VERSION}"
