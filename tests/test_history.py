import importlib.util
import json
from pathlib import Path
import unittest

SPEC = importlib.util.spec_from_file_location("rss_history", Path(__file__).resolve().parents[1] / "custom_components/rss_ticker/history.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)
merge = MODULE.merge_items

def item(n, **kwargs):
    return {"id":str(n), "title":f"Title {n}", "link":f"https://example.test/{n}", **kwargs}

class HistoryTests(unittest.TestCase):
    def test_initial_ten_not_invented_as_twentyfive(self):
        self.assertEqual(len(merge([item(n) for n in range(10)], [], 25)), 10)
    def test_rollover_accumulates_and_limits(self):
        old = [item(n) for n in range(10,0,-1)]
        current = [item(n) for n in range(15,5,-1)]
        result = merge(current,old,12)
        self.assertEqual([x["id"] for x in result], [str(n) for n in range(15,3,-1)])
    def test_unchanged_response_no_duplicates(self):
        data = [item(2),item(1)]
        self.assertEqual(merge(data,data,25), data)
    def test_current_title_updates_same_identity(self):
        self.assertEqual(merge([item(1,title="Edited")],[item(1)],25), [item(1,title="Edited")])
    def test_guid_changes_same_link_not_duplicated(self):
        self.assertEqual(len(merge([item(1,id="new")],[item(1)],25)), 1)
    def test_empty_feed_preserves_history(self):
        self.assertEqual(merge([],[item(1)],25), [item(1)])
    def test_saved_json_restores_history(self):
        payload=json.loads(json.dumps({"url":"feed-a", "items":[item(2),item(1)]}))
        self.assertEqual(MODULE.restore_items(payload,"feed-a",25), [item(2),item(1)])
    def test_changed_url_does_not_mix_feeds(self):
        self.assertEqual(MODULE.restore_items({"url":"feed-a","items":[item(1)]},"feed-b",25), [])
    def test_shrink_history(self):
        self.assertEqual(len(merge([],[item(n) for n in range(25)],5)),5)
    def test_blank_titles_and_malformed_records(self):
        self.assertEqual(merge([None,{"title":" "},item(1)],[],25),[item(1)])
    def test_invalid_store_starts_empty(self):
        self.assertEqual(MODULE.restore_items(None,"feed-a",25),[])
        self.assertEqual(MODULE.restore_items({"url":"feed-a","items":"bad"},"feed-a",25),[])

class EntityDecodingTests(unittest.TestCase):
    def test_screenshot_punctuation(self):
        title = "Trump&#8217;s &#8220;Made in China&#8221; Gaffe Sparks Fears"
        result = merge([item(1, title=title)], [], 25)
        self.assertEqual(result[0]["title"], "Trump’s “Made in China” Gaffe Sparks Fears")
    def test_named_and_hex_entities(self):
        self.assertEqual(MODULE.decode_text("A &amp; B &quot;quoted&quot; &#x2014; C"), 'A & B "quoted" — C')
    def test_double_encoded(self):
        self.assertEqual(MODULE.decode_text("Trump&amp;#8217;s &amp;quot;headline&amp;quot;"), 'Trump’s "headline"')
    def test_saved_history_repaired_without_clearing(self):
        payload={"url":"feed-a", "items":[item(1,title="Old&#8217;s title")]}
        self.assertEqual(MODULE.restore_items(payload,"feed-a",25)[0]["title"], "Old’s title")
    def test_unicode_and_literal_ampersand_preserved(self):
        text="Résumé — already “correct” & still readable"
        self.assertEqual(MODULE.decode_text(text),text)
    def test_markup_remains_literal_text(self):
        self.assertEqual(MODULE.decode_text("&lt;img src=x onerror=alert(1)&gt;"),"<img src=x onerror=alert(1)>")
