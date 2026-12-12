"""Unit tests for the deterministic parts of analyzer.py. No network, no keys."""
from backend.analyzer import (
    badges_for, compute_score, merge_shared, normalize, quote_in, split_sentences, verify_shared,
)
from backend.models import CompetitorMatch, SharedLine, VoiceProfile

OWNER = """# Juniper Street Coffee
We roast every bean in small batches. Our baristas are passionate about coffee!
Come for the **cozy atmosphere** and stay for the community.
Open 7am.
"""
COMP_URL = "https://rival.example"
COMP = "We're passionate about coffee and roast in small batches right here in Austin."


def test_normalize_unifies_quotes_case_and_markdown():
    assert normalize("We’re **Passionate** [about](http://x.y) coffee!") == "we're passionate about coffee"


def test_split_sentences_drops_short_and_duplicate_lines():
    s = split_sentences(OWNER + "\nWe roast every bean in small batches.")
    assert s == [
        "We roast every bean in small batches.",
        "Our baristas are passionate about coffee!",
        "Come for the cozy atmosphere and stay for the community.",
    ]


def test_quote_in_ignores_formatting_but_requires_the_words():
    assert quote_in("come for the cozy atmosphere", OWNER)
    assert not quote_in("come for the cheap atmosphere", OWNER)
    assert not quote_in("", OWNER)


def _line(owner, comp_line, url=COMP_URL):
    return SharedLine(owner_line=owner, matches=[CompetitorMatch(competitor="Rival", line=comp_line, url=url)])


def test_verify_drops_invented_quotes_and_unknown_urls():
    shared = [
        _line("Our baristas are passionate about coffee!", "We're passionate about coffee"),  # real
        _line("We roast every bean in small batches.", "We hand-roast daily"),                # comp quote invented
        _line("We never close.", "We're passionate about coffee"),                            # owner quote invented
        _line("Come for the cozy atmosphere and stay for the community.",
              "We're passionate about coffee", url="https://other.example"),                  # url not extracted
    ]
    out = verify_shared(shared, OWNER, {COMP_URL: COMP})
    assert [v.owner_line for v in out] == ["Our baristas are passionate about coffee!"]


def test_score_is_percent_of_owner_sentences_with_verified_match():
    sentences = split_sentences(OWNER)  # 3 sentences
    verified = [_line("Our baristas are passionate about coffee!", "x")]
    assert compute_score(sentences, verified) == 33
    assert compute_score(sentences, []) == 0
    assert compute_score([], verified) == 0


def test_score_counts_partial_owner_quote_inside_sentence():
    sentences = split_sentences(OWNER)
    verified = [_line("passionate about coffee", "x"), _line("roast every bean in small batches", "x")]
    assert compute_score(sentences, verified) == 67


def test_badges():
    voice = VoiceProfile(never_say=["artisanal", "best in town"], must_mention=["Juniper Street", "since 2014"])
    good = badges_for("Roasted on Juniper Street since 2014.", voice)
    assert good.no_never_say and good.uses_must_mention
    bad = badges_for("The best in town artisanal roast.", voice)
    assert not bad.no_never_say and not bad.uses_must_mention


def test_badges_match_whole_words_only_and_empty_lists_pass():
    voice = VoiceProfile(never_say=["art"])
    assert badges_for("Our artisans pour slowly.", voice).no_never_say
    assert badges_for("Anything.", VoiceProfile()).uses_must_mention


def test_merge_shared_counts_an_owner_line_once_across_parallel_calls():
    a = SharedLine(owner_line="We roast every bean in small batches.",
                   matches=[CompetitorMatch(competitor="A", line="We roast in small batches.", url="https://a.example")])
    b = SharedLine(owner_line="We roast every bean in small batches!",
                   matches=[CompetitorMatch(competitor="B", line="Small batch roasting.", url="https://b.example"),
                            CompetitorMatch(competitor="A", line="We roast in small batches.", url="https://a.example")])
    [m] = merge_shared([a, b])
    assert [x.competitor for x in m.matches] == ["A", "B"]
    sentences = ["We roast every bean in small batches.", "Open daily from seven.", "Dogs are welcome here.", "Ask about beans."]
    assert compute_score(sentences, [m]) == 25
