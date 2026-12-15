from backend.services import topic_groups as tg


def test_labels_by_story_number_and_none_for_what_is_missing():
    assert tg.parse_labels('{"1": "जिन्ना बयान", "2": " ", "3": 5}', 3) == ["जिन्ना बयान", None, None]
    assert tg.parse_labels('{"2": "वोट चोरी"}', 2) == [None, "वोट चोरी"]
    assert tg.parse_labels("not json", 2) == [None, None]


def test_groups_keep_each_label_once_and_drop_odd_ones():
    raw = '{"topics": [{"name": "A", "keys": [1, 2, 9, true]}, {"name": "B", "keys": [2, 3]}, {"name": "", "keys": [4]}, {"name": "C", "keys": []}]}'
    assert tg.parse_groups(raw, 4) == [{"name": "A", "keys": [1, 2]}, {"name": "B", "keys": [3]}]
    assert tg.parse_groups('{"topics": "x"}', 3) == []
    assert tg.parse_groups("not json", 3) == []
