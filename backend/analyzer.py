"""Person 2: Step 3 (Compare) and Step 4 (Rewrite).

Claude finds and rewrites. Code decides: quote verification, the score and the
badges are deterministic and unit-tested in backend/test_analyzer.py.
"""
import json
import re
from concurrent.futures import ThreadPoolExecutor

from backend.llm import ask_json
from backend.models import (
    Badges, Competitor, CompetitorMatch, Rewrite, RewriteList, SharedLine, SharedList,
    VoiceProfile,
)

MIN_SENTENCE_WORDS = 4
REWRITE_BATCH = 2   # shared lines per parallel rewrite call
REWRITE_WORKERS = 4   # ceiling on parallel Claude calls in rewrite()

_QUOTES = str.maketrans({"‘": "'", "’": "'", "“": '"', "”": '"',
                         "–": "-", "—": "-", " ": " "})


# ---------- deterministic helpers ----------

def strip_markdown(text: str) -> str:
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)          # images
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)        # links -> label
    text = re.sub(r"https?://\S+", " ", text)                   # bare urls
    text = re.sub(r"^[#>\-*+\s]+", "", text, flags=re.M)        # headings, bullets
    text = re.sub(r"[*_`|]", "", text)                          # emphasis, tables
    return text


def normalize(text: str) -> str:
    """Lowercase, unify quotes/dashes, drop punctuation, collapse whitespace."""
    text = strip_markdown(text).translate(_QUOTES).lower()
    text = re.sub(r"[^\w\s']", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def split_sentences(text: str) -> list[str]:
    """Owner sentences used as the score denominator."""
    clean = strip_markdown(text).translate(_QUOTES)
    parts = re.split(r"(?<=[.!?])\s+|\n+", clean)
    out, seen = [], set()
    for p in parts:
        s = re.sub(r"\s+", " ", p).strip()
        key = normalize(s)
        if len(key.split()) >= MIN_SENTENCE_WORDS and key not in seen:
            seen.add(key)
            out.append(s)
    return out


def quote_in(quote: str, page_text: str) -> bool:
    q = normalize(quote)
    return bool(q) and q in normalize(page_text)


def verify_shared(shared: list[SharedLine], owner_text: str,
                  competitor_pages: dict[str, str]) -> list[SharedLine]:
    """Keep only matches whose quotes really appear in the extracted text.

    competitor_pages maps competitor URL -> extracted markdown.
    """
    verified: list[SharedLine] = []
    for item in shared:
        if not quote_in(item.owner_line, owner_text):
            continue
        matches = [m for m in item.matches
                   if m.url in competitor_pages and quote_in(m.line, competitor_pages[m.url])]
        if matches:
            verified.append(SharedLine(owner_line=item.owner_line, matches=matches))
    return verified


def merge_shared(parts: list[SharedLine]) -> list[SharedLine]:
    """Join per-competitor results: one entry per owner line, matches de-duplicated.
    The score counts owner lines, so the same line found by two calls must count once."""
    merged: dict[str, SharedLine] = {}
    for item in parts:
        key = normalize(item.owner_line)
        if key not in merged:
            merged[key] = SharedLine(owner_line=item.owner_line, matches=[])
        have = {(m.url, normalize(m.line)) for m in merged[key].matches}
        for m in item.matches:
            if (m.url, normalize(m.line)) not in have:
                merged[key].matches.append(m)
                have.add((m.url, normalize(m.line)))
    return list(merged.values())


def compute_score(owner_sentences: list[str], verified: list[SharedLine]) -> int:
    """0-100: % of owner sentences that contain or sit inside a verified owner_line."""
    if not owner_sentences:
        return 0
    lines = [normalize(v.owner_line) for v in verified]
    hit = 0
    for s in owner_sentences:
        ns = normalize(s)
        if any(ln and (ln in ns or ns in ln) for ln in lines):
            hit += 1
    return round(100 * hit / len(owner_sentences))


def _contains_term(text: str, term: str) -> bool:
    t = normalize(term)
    return bool(t) and re.search(rf"(?<!\w){re.escape(t)}(?!\w)", normalize(text)) is not None


def badges_for(after: str, voice: VoiceProfile) -> Badges:
    """no_never_say: none of the never-say words appear.
    uses_must_mention: at least one must-mention fact appears (true if none were given)."""
    no_never = not any(_contains_term(after, w) for w in voice.never_say)
    uses_must = (not voice.must_mention) or any(_contains_term(after, f) for f in voice.must_mention)
    return Badges(no_never_say=no_never, uses_must_mention=uses_must)


# ---------- Claude steps ----------

def _compare_one(owner_url: str, owner_text: str, name: str, url: str, text: str) -> list[SharedLine]:
    prompt = (
        "Find every sentence on the OWNER site that says the same thing as at least one "
        "sentence on the COMPETITOR site, in meaning or in words. Quote both sentences EXACTLY "
        "as they appear, character for character. Use the competitor's name and URL exactly "
        "as given in its header. Skip addresses, hours, menus, prices and navigation text.\n\n"
        f"=== OWNER | {owner_url} ===\n{owner_text}\n\n"
        f"=== COMPETITOR: {name} | {url} ===\n{text}"
    )
    return verify_shared(ask_json(prompt, SharedList).shared, owner_text, {url: text})


def compare(owner_url: str, owner_text: str, competitors: list[Competitor],
            competitor_pages: dict[str, str]) -> list[SharedLine]:
    """Step 3. One Claude call per competitor, run in parallel, verified, then merged."""
    if not competitor_pages:
        return []
    names = {c.url: c.name for c in competitors}
    with ThreadPoolExecutor(max_workers=len(competitor_pages)) as pool:
        parts = pool.map(lambda kv: _compare_one(owner_url, owner_text, names.get(kv[0], kv[0]), *kv),
                         competitor_pages.items())
        return merge_shared([s for part in parts for s in part])


def _rewrite_batch(owner_url: str, owner_text: str, lines: list[str], voice: VoiceProfile) -> list[Rewrite]:
    prompt = (
        "Rewrite each BEFORE line so it no longer sounds like the competitors. Use ONLY facts "
        "found in the owner's site text below. For each rewrite, name the fact you used and "
        f"set source_url to {owner_url}. Write in the owner's voice.\n\n"
        f"Tone words: {', '.join(voice.tone_words)}\n"
        f"Owner's own sample: {voice.sample}\n"
        f"Never say: {', '.join(voice.never_say) or '(none)'}\n"
        f"Mention where natural: {', '.join(voice.must_mention) or '(none)'}\n\n"
        f"BEFORE lines:\n{json.dumps(lines, indent=2)}\n\n"
        f"=== OWNER SITE | {owner_url} ===\n{owner_text}"
    )
    drafts = ask_json(prompt, RewriteList).rewrites
    return [Rewrite(**d.model_dump(), badges=badges_for(d.after, voice)) for d in drafts]


def rewrite(owner_url: str, owner_text: str, shared: list[SharedLine],
            voice: VoiceProfile) -> list[Rewrite]:
    """Step 4. Rewrites each shared line using only facts from the owner's site.
    Lines go out in small batches that run in parallel; order is kept."""
    lines = [s.owner_line for s in shared]
    if not lines:
        return []
    batches = [lines[i:i + REWRITE_BATCH] for i in range(0, len(lines), REWRITE_BATCH)]
    with ThreadPoolExecutor(max_workers=min(len(batches), REWRITE_WORKERS)) as pool:
        results = pool.map(lambda b: _rewrite_batch(owner_url, owner_text, b, voice), batches)
        return [r for batch in results for r in batch]
