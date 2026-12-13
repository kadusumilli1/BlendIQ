# BlendIQ: Technical Requirements

**Pitch:** "Sounds like everyone else." A local business sees which of its website lines say the same thing as nearby competitors, gets a 0-100 sameness score, and gets rewrites built only from its own facts, in its own voice.

Event: Claude Community × Tavily Build Day, Track 2 (Main Street).

## 1. Rules that make it trustworthy

1. **Claude finds and writes. Code decides.** Quote verification, the score, and the badges are plain Python with unit tests.
2. **Every quote is real.** A match survives only if both quotes appear in the extracted page text (after normalizing case, quotes, punctuation, markdown).
3. **Every rewrite cites a fact** from the owner's own site and its `source_url`.
4. **Reruns cost nothing.** Raw Tavily responses are cached in `cache/` (gitignored).
5. **The demo never dies.** "Load saved run" works with no keys and no backend (bundled `data/sample_run.json`).

## 2. Architecture

```
React (Vite, :5173) ──/api proxy──▶ FastAPI (:8000) backend/main.py
                                         │
                ┌────────────────────────┼─────────────────────────┐
                ▼                        ▼                         ▼
   tavily_pipeline.py (P1)        analyzer.py (P2)            llm.py (P4)
   Step 1 Find: Tavily search     Step 3 Compare: Claude      ask_json(): one Claude
     + Claude filter to 5           + verify quotes in code     call → Pydantic object
   Step 2 Read: 1 batch extract   Step 4 Rewrite: Claude
     → cache/*.json                 + badges in code
```

Model: chosen per task in `backend/model_routes.py` by the answer schema's name; there is no default. Claude calls send the schema as `output_config.format` and are validated with Pydantic.

## 3. Pipeline steps

| Step | Who | Input | Call | Output | Code checks |
|---|---|---|---|---|---|
| 1 Find | P1 | type, neighborhood, owner URL | `TavilyClient(key).search(query="{type} {neighborhood} Austin", search_depth="basic", max_results=10)` then 1 Claude call | `{"competitors":[{"name","url"}]}` (≤5) | Drop blocked domains (Yelp, Google, TripAdvisor, lists, news); keep only URLs that were in the search results; drop owner domain |
| 2 Read | P1 | owner + 5 URLs | One `tavily.extract(urls=[...], format="markdown")` | `{url: raw_content}` + read status | `<300` chars = thin; status text `"4 of 5 competitors read, 1 thin or skipped"` |
| 3 Compare | P2 | owner text + competitor texts | 1 Claude call | `{"shared":[{"owner_line","matches":[{"competitor","line","url"}]}]}` | Both quotes must appear in extracted text; unverified matches dropped; score = round(100 × owner sentences with ≥1 verified match ÷ owner sentences) |
| 4 Rewrite | P2 | shared lines + owner text + voice | 1 Claude call | `{"rewrites":[{"before","after","fact_used","source_url"}]}` | Badges: `no_never_say` (no never-say term, whole-word), `uses_must_mention` (≥1 must-mention term, or none given) |

Owner sentences (score denominator): markdown stripped, split on `.!?` and newlines, ≥4 words, deduplicated (`analyzer.split_sentences`).

## 4. API

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | none | `{"ok": true, "anthropic_key": bool, "tavily_key": bool}` (booleans only, never key values) |
| GET | `/api/sample-run` | none | `AnalyzeResponse` from `data/sample_run.json` |
| POST | `/api/analyze` | `AnalyzeRequest` | `AnalyzeResponse`; `503` if a key is missing; `422` if the owner site can't be read |
| POST | `/api/find-customers` | `{request: AnalyzeRequest, competitors}` | `FindCustomersResponse` (verified competitor-review gaps + pitches); `503` no key; `422` no competitors |
| GET | `/api/sample-leads` | none | `FindCustomersResponse` from `data/sample_leads.json` |
| POST | `/api/permits` | `AnalyzeRequest` | `PermitsResponse`: permits cited from official US government pages (.gov, or .us under a state code) for the request's city and state, each quote verified; `503` no key |
| POST | `/api/permits/ask` | `PermitQuestion` {request, question 3-200 chars} | `PermitsResponse` for one special request (e.g. sidewalk tables), same verification; `422` bad question, `503` no key |
| GET | `/api/sample-permits` | none | `PermitsResponse` from `data/sample_permits.json` |
| POST | `/api/events` | `AnalyzeRequest` | `EventsResponse`: upcoming local events with a verified quote, date and idea; `503` no key |
| GET | `/api/sample-events` | none | `EventsResponse` from `data/sample_events.json` |

CORS allows `http://localhost:5173` and `http://127.0.0.1:5173`.

### Request: `AnalyzeRequest`

```json
{
  "website": "https://yourshop.com",
  "business_type": "coffee shop",
  "neighborhood": "East Austin",
  "city": "Austin",
  "state": "TX",
  "voice": {
    "tone_words": ["warm", "neighborly", "unhurried"],
    "sample": "Pull up a chair.",
    "never_say": ["artisanal"],
    "must_mention": ["since 2014"]
  }
}
```

### Response: `AnalyzeResponse`

```json
{
  "request": { "...": "echo of AnalyzeRequest" },
  "competitors": [{ "name": "", "url": "" }],
  "read_status": { "owner_read": true, "competitors_total": 5, "competitors_read": 4, "thin_or_skipped": 1, "summary": "4 of 5 competitors read, 1 thin or skipped" },
  "owner_sentence_count": 10,
  "score": 40,
  "shared": [{ "owner_line": "", "matches": [{ "competitor": "", "line": "", "url": "" }] }],
  "rewrites": [{ "before": "", "after": "", "fact_used": "", "source_url": "", "badges": { "no_never_say": true, "uses_must_mention": false } }],
  "source": "live | cache | sample"
}
```

Source of truth: `backend/models.py`. Mirror: `frontend/src/types.ts`. Example: `data/sample_run.json` (fictional businesses on `.example` domains; `backend/test_contract.py` checks it).

## 5. UI

- Input form: website, business type, neighborhood; "Your voice": 3 tone words, one sample, never-say words, must-mention facts.
- Two one-click voice presets: **Warm neighborhood**, **Bold and nerdy** (`frontend/src/presets.ts`).
- Score + read-status banner.
- Side-by-side owner vs competitor quotes, each linked to its page.
- Rewrites with pass/fail badges and a Copy button.
- **Load saved run**: `GET /api/sample-run`, falls back to the bundled JSON if the backend is down.

## 6. Team split (zero-collision file ownership)

| Person | Owns | Done when |
|---|---|---|
| **P1 Backend: Kamal** | `backend/tavily_pipeline.py` | `python -m backend.tavily_pipeline --website ... --type "coffee shop" --neighborhood "East Austin"` prints 5 real competitors and a read status; second run says `from_cache: true` |
| **P2 Backend: Kamal** | `backend/analyzer.py`, `backend/test_analyzer.py` | Prompts tuned on 2-3 real Austin sites; `pytest backend` green; no unverified quote reaches the UI |
| **P3 Frontend: Johnna** | `frontend/**` | `npm run build` clean; saved run and live run both render; works at phone width |
| **P4 Integrator: Uma** | `backend/main.py`, `backend/models.py`, `backend/llm.py`, `data/sample_run.json`, docs | Live run end to end; real cached run saved as the demo fallback |
| **Presentation: Venessa** | Slides, demo script | 3-minute pitch rehearsed on the saved run; live run shown if network is up |

Schema changes (`models.py` ↔ `types.ts` ↔ `sample_run.json`) go through P4 in one commit so nobody breaks.

## 7. Demo plan

1. Pre-warm: run 2-3 real Austin businesses before judging so `cache/` holds every Tavily response. Save the best response as `data/sample_run.json` (`source: "sample"`).
2. Live: enter a real shop, click a voice preset, Analyze (cache makes it fast and free on Tavily).
3. Show: score banner → the side-by-side quotes (click a link to prove it's real) → rewrites with badges → Copy.
4. If Wi-Fi, keys, or quota fail: **Load saved run**. No backend needed.

## 8. Stretch (only after 1:45 PM, only if the core works)

`backend/permits.py`: Tavily search limited to `*.gov` and `*.us`, kept only if `.gov` or `.<state>.us`, naming the city and state → extract top 3 → Claude lists permits, issuer, exact source URL → `drop_unsourced()` removes any permit whose URL wasn't extracted. The deterministic guard is already written; `find_permits()` is a stub.

## 9. Cost

Haiku 5.5 ($0.10 / $0.50 per M tokens) picks, matches and extracts; Sonnet 5.5 ($2 / $10) writes posts and rewrites and lists permits; Opus 5.5 ($4 / $20) is used only after a cheaper answer fails validation. Spend is capped per day (`BLENDIQ_DAILY_BUDGET_USD`) and repeated requests are answered from `cache/`. Real cost per run: `python -m backend.usage`.
