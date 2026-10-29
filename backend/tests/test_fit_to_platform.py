from backend.pipeline.generator import fit_to_platform

LONG_HI = (
    "राष्ट्र सर्वोपरि है। " * 12
    + "यह हमारा संकल्प है।\n\n#भारत #जयश्रीराम #संकल्प"
)


def test_a_post_that_fits_is_left_alone():
    assert fit_to_platform("छोटी पोस्ट। #भारत", "X") == "छोटी पोस्ट। #भारत"
    assert fit_to_platform(LONG_HI, "Facebook") == LONG_HI


def test_an_x_post_is_cut_to_280_without_half_a_sentence():
    out = fit_to_platform(LONG_HI, "X")
    assert len(out) <= 280
    body = out.split("\n\n#")[0]
    assert body.endswith("।")


def test_a_long_body_is_cut_at_its_last_sentence_end():
    out = fit_to_platform("राष्ट्र सर्वोपरि है। " * 30, "X")
    assert len(out) <= 280
    assert out.endswith("।")


def test_hashtags_go_before_the_body_is_cut():
    body = "a" * 240 + "."
    out = fit_to_platform(body + "\n\n#one #two #three #four #five", "X")
    assert out.startswith(body)
    assert len(out) <= 280


def test_a_good_rewrite_is_used_and_a_failed_one_falls_back():
    assert fit_to_platform(LONG_HI, "X", shorten=lambda t, n: "संक्षेप में: राष्ट्र सर्वोपरि। #भारत") == "संक्षेप में: राष्ट्र सर्वोपरि। #भारत"

    def broken(t, n):
        raise RuntimeError("api down")

    assert len(fit_to_platform(LONG_HI, "X", shorten=broken)) <= 280
    assert len(fit_to_platform(LONG_HI, "X", shorten=lambda t, n: t)) <= 280


def test_a_reddit_post_loses_its_hashtags():
    post = "शीर्षक यहाँ\n\nपहला पैराग्राफ़ #जय_श्री_राम के साथ।\n\n#BharatFirst #ViksitBharat #जयश्रीराम"
    out = fit_to_platform(post, "Reddit")
    assert "#" not in out
    assert out.startswith("शीर्षक यहाँ")
    assert "जय श्री राम के साथ" in out
    assert fit_to_platform(post, "X").count("#") >= 1  # other platforms keep theirs
