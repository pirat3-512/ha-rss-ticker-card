"""Bounded per-feed headline history; no Home Assistant dependencies."""
def merge_items(current, previous, limit):
    """Current feed order first, then retained older entries, with stable deduplication."""
    result, seen_ids, seen_links = [], set(), set()
    limit = max(1, min(100, int(limit)))
    for item in [*current, *previous]:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()[:1000]
        if not title:
            continue
        link = str(item.get("link") or "")[:4096]
        identity = str(item.get("id") or link or title)[:4096]
        if identity in seen_ids or (link and link in seen_links):
            continue
        result.append({"id": identity, "title": title, "link": link})
        seen_ids.add(identity)
        if link:
            seen_links.add(link)
        if len(result) >= limit:
            break
    return result

def restore_items(payload, url, limit):
    """Never carry history from a previously configured feed URL."""
    if not isinstance(payload, dict) or payload.get("url") != url:
        return []
    items = payload.get("items")
    return merge_items([], items, limit) if isinstance(items, list) else []
