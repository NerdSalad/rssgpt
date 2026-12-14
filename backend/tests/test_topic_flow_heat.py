from backend.services import topic_flow as tf


def test_heat_scores_by_card_number_and_none_for_what_is_missing_or_odd():
    assert tf.parse_heat('{"heat": {"1": 3, "2": 0, "3": 2}}', 3) == [3, 0, 2]
    assert tf.parse_heat('{"heat": {"1": 3, "2": 9, "3": "x"}}', 3) == [3, None, None]
    assert tf.parse_heat('{"heat": {"2": 1}}', 3) == [None, 1, None]
    assert tf.parse_heat('{"heat": [1, 2]}', 2) == [None, None]
    assert tf.parse_heat("not json", 2) == [None, None]
