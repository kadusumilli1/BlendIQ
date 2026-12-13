"""Content Calendar: one social post a day for next week.

Claude writes. Code decides: a post survives only if the fact it is built on is a
sentence on the owner's site, it uses no never-say word, and it does not repeat
another day's fact or wording.
"""
from backend.analyzer import badges_for, normalize, quote_in
from backend.leads import MARKUP
from backend.llm import ask_json
from backend.models import ContentPlanRequest, ContentPlanResponse, Post, PostDraft, PostList
from backend.tavily_pipeline import extract_pages

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
ANGLES = [
    "Who it's for",
    "How it works",
    "Behind the scenes",
    "Meet the people",
    "Proof or results",
    "Visit or offer",
    "Community or a question to followers",
]
OPTIONS_PER_DAY = 2      # Claude drafts 2 per day; code keeps the first that passes
MIN_FACT_WORDS = 6
MAX_OVERLAP = 0.5        # word-set overlap above this means two posts say the same thing


def overlap(a: str, b: str) -> float:
    """Jaccard overlap of the two texts' word sets."""
    wa, wb = set(normalize(a).split()), set(normalize(b).split())
    return len(wa & wb) / len(wa | wb) if wa and wb else 0.0


def pick_posts(drafts: list[PostDraft], owner_url: str, owner_text: str, req) -> list[Post]:
    """First valid draft per day, in day order. Valid: the fact is on the owner page and
    long enough, no link markup, no never-say word, and neither the fact nor the post
    repeats a post already kept."""
    kept: list[Post] = []
    for day in range(7):
        for d in (x for x in drafts if x.day == day):
            text, fact = d.text.strip(), d.fact.strip()
            if not text or MARKUP.search(text) or MARKUP.search(fact):
                continue
            if len(normalize(fact).split()) < MIN_FACT_WORDS or not quote_in(fact, owner_text):
                continue
            badges = badges_for(text, req.voice)
            if not badges.no_never_say:
                continue
            if any(normalize(fact) == normalize(p.fact) or overlap(text, p.text) > MAX_OVERLAP for p in kept):
                continue
            kept.append(Post(day=day, angle=d.angle.strip(), text=text, fact=fact,
                             source_url=owner_url, badges=badges))
            break
    return kept


def plan_week(body: ContentPlanRequest) -> ContentPlanResponse:
    req = body.request
    pages, from_cache = extract_pages([req.website])
    owner_text = pages.get(req.website, "")
    if not owner_text:
        raise ValueError(f"Could not read {req.website}. Run the analysis again.")

    days = "\n".join(f"- day {i} ({DAYS[i]}): {ANGLES[i]}" for i in range(7))
    avoid = "\n".join(f"- {line}" for line in body.avoid[:40]) or "(none)"
    v = req.voice
    prompt = (
        f"Write next week's social media posts for a {req.business_type} in "
        f"{req.neighborhood}, {req.place}. One post a day, each with a different angle:\n{days}\n\n"
        f"Write {OPTIONS_PER_DAY} different options for every day.\n"
        "Rules for every post:\n"
        "- Build it on ONE specific fact from the owner's site below. Put that sentence in "
        "`fact`, copied EXACTLY, character for character. Use a different fact every day.\n"
        "- It must make sense on its own to someone scrolling a feed: never answer a question "
        "nobody asked (no opening with 'Yes!'), never refer to 'above' or a page.\n"
        "- 1 to 3 short sentences, in the owner's voice. No hashtags, no emoji, no links.\n"
        "- Do not reuse the generic lines competitors also say (listed below).\n"
        "- `angle`: a 2 to 4 word label for what the post is about.\n\n"
        f"Tone words: {', '.join(v.tone_words) or '(none)'}\n"
        f"Owner's own sample: {v.sample or '(none)'}\n"
        f"Never say: {', '.join(v.never_say) or '(none)'}\n"
        f"Mention where natural: {', '.join(v.must_mention) or '(none)'}\n\n"
        f"Generic lines to avoid:\n{avoid}\n\n"
        f"=== OWNER SITE | {req.website} ===\n{owner_text}"
    )
    drafts = ask_json(prompt, PostList).posts
    posts = pick_posts(drafts, req.website, owner_text, req)
    n = len(posts)
    return ContentPlanResponse(
        request=req,
        posts=posts,
        summary=f"{n} post{'s' if n != 1 else ''}, each built on a fact from your site",
        source="cache" if from_cache else "live",
    )
