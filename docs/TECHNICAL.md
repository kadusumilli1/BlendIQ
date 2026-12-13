# BlendIQ: Technical overview

One-page summary of how BlendIQ works. Full spec: [TECH_REQUIREMENTS.md](../TECH_REQUIREMENTS.md).

## Core principle

**Claude finds and writes. Code decides.** Every claim the UI shows (a quote, a score, a badge) is checked by plain, unit-tested Python before it reaches the user. Model output is never trusted directly.

## Architecture

```
React + Vite (:5173) ──/api proxy──▶ FastAPI (:8000)  backend/main.py
                                         │
            ┌────────────────────────────┼────────────────────────────┐
            ▼                            ▼                            ▼
  tavily_pipeline.py              analyzer.py                    llm.py
  1 Find  · Tavily search         3 Compare · Claude             ask_json(): every Claude call,
  2 Read  · Tavily batch extract  4 Rewrite · Claude             schema-validated via Pydantic
            │                            │
       cache/*.json              deterministic checks
   (raw Tavily responses)     (verify, score, badges)
```

**Stack:** Python 3.11, FastAPI, Pydantic, `anthropic` SDK, `tavily-python` · React 18, TypeScript, Vite (no UI libraries) · Models routed per task (`backend/model_routes.py`).

## Pipeline: one `POST /api/analyze`

| Step | Calls | What code enforces |
|---|---|---|
| **1 Find** | 2 Tavily searches in parallel + 1 Claude call that picks direct competitor sites and pulls business names out of directories and listicles; then 1 parallel Tavily search per name to find its own site | Blocklist drops Yelp, Google, maps, delivery apps, news, directories and "best of" lists. A chosen URL must come from Tavily results, match the business name in title and domain, and is cut back to the homepage. The owner's domain is dropped. |
| **2 Read** | 1 Tavily `extract` (owner + 5 URLs, markdown) | Pages under 300 characters count as thin and are excluded. The read status (e.g. "4 of 5 competitors read") is computed in code. |
| **3 Compare** | 1 Claude call: find owner sentences that match a competitor sentence, quoted exactly | `verify_shared()` keeps a match only if **both** quotes appear in the extracted text after normalization (case, curly quotes, dashes, punctuation, markdown). Invented quotes are dropped. |
| **4 Rewrite** | 1 Claude call: rewrite each shared line from owner-site facts, in the owner's voice | Each rewrite must name `fact_used` + `source_url`. Badges are computed with whole-word matching: `no_never_say` (no banned word appears) and `uses_must_mention` (at least one required fact appears, or none were given). |

**Score** = `round(100 × owner sentences with ≥1 verified match ÷ owner sentences)`. Owner sentences are the site text with markdown stripped, split on `.!?` and newlines, with ≥4 words and duplicates removed.

**Cost per live run:** 1 Tavily search + 1 extract, then one Claude call to pick competitors, one per competitor to compare, and one per two shared lines to rewrite, on Haiku and Sonnet. On the small sample shops, five comparisons and two rewrite calls cost about $0.01 (2026-12-13); real pages are longer and cost more. Reruns hit `cache/`. Any route answers `429` at the daily budget and `502` if the AI answer is refused or unreadable.

## API contract

| Method | Path | Returns |
|---|---|---|
| `GET` | `/health` | `{ok, anthropic_key, tavily_key}`: booleans only, never key values |
| `POST` | `/api/analyze` | `AnalyzeResponse`. Returns `503` if a key is missing, `422` if the owner site can't be read. |
| `GET` | `/api/sample-run` | Bundled demo run (`data/sample_run.json`) |
| `POST` | `/api/find-customers` | `FindCustomersResponse` for `{request, competitors}` from the saved run. `503` if a key is missing, `422` if there are no competitors. |
| `GET` | `/api/sample-leads` | Bundled Find Customers demo (`data/sample_leads.json`) |

`AnalyzeResponse` = `{request, competitors, read_status, owner_sentence_count, score, shared[], rewrites[], source: live|cache|sample}`. One schema in three mirrored places: `backend/models.py` = `frontend/src/types.ts` = `data/sample_run.json`, checked by `test_contract.py`.

## Find Customers (`backend/leads.py`)

Reads public reviews of the competitors already found and shows what their customers complained about. Each competitor runs its own search → read → gaps → pitches pipeline in parallel (thread pool), and the owner's site is read alongside, so a run takes about as long as the slowest competitor (~10s, down from ~28s).

| Step | Calls | What code enforces |
|---|---|---|
| Find reviews | 1 Tavily `search` per competitor (`"{name} {city} reviews"`, Tripadvisor + Yelp only) | Title must contain the competitor's full name; listing and search pages are dropped. |
| Read | 1 Tavily `extract` per competitor (its Tripadvisor page); Yelp uses search snippets because its extract fails | Pages under 300 characters are dropped. |
| Gaps | 1 Claude call per competitor (up to 3 gaps each): complaints quoted exactly, with the review link and date | `verify_gaps()` keeps a gap only if the quote is in that competitor's fetched text. The link must be that page or printed on it, else it falls back to the page. A date not on the page is cleared. The competitor name comes from code. Merged newest first, 8 max. |
| Pitches | 1 Claude call per competitor: answer each gap from the owner's own site facts | Empty when no site fact directly solves the complaint. Badges from `badges_for()`. |

Reddit and X were tested as sources (2026-12-12): Tavily returns no Reddit results and Reddit's public search returns 403, so they are not used.

## Compliance (`backend/permits.py`) and Community Events (`backend/events.py`)

Same shape as Find Customers: parallel Tavily searches → one batch extract → one Claude call → code verification.

| Page | Sources | What code enforces |
|---|---|---|
| Compliance | Tavily `include_domains` = City of Austin and Texas state sites | `drop_unsourced()`: the permit's `source_url` must be an extracted page, and its quote must be on that page (no link/image markup). Not legal advice; the page says so. |
| Community Events | Tavily searches limited to the last month | The quote must be on the extracted source page, at least 6 words and more than the event title. A date not printed on the page is cleared. De-duplicated, 8 max. |

## Frontend

- **First screen:** one website field and a pair of shared lines from the sample run, labelled as a sample. The next step asks for the business (name, type, address or neighborhood, city, state); the last, voice, is optional.
- **Today (home):** three next actions (the most copied line, next week's first post, permits), then the score, the shared-line chips and this run's figures. The result is saved in `localStorage`.
- **Menu:** Customers (Find Customers, Community Events, Competitors), Marketing (Market Intelligence, Marketing Strategy, Content Calendar), Legal (Compliance), Money, Business & voice.
- **Money (`money.ts`, `Money.tsx`):** the owner adds a bank or card CSV. It is read, sorted by fixed rules and saved in the browser only; no route or model sees it. The page shows sales, business costs, a tax set-aside at the owner's percent, spending by type, federal estimated tax dates and a CSV for an accountant. It prepares only and files nothing.
- **Design:** paint-chip cards in slate ink and Schibsted Grotesk, light and dark.

## Reliability

- **The demo never dies:** the sample run loads from the API, or from a copy bundled into the build if the backend is down.
- **Deterministic caching:** Tavily responses are keyed by a SHA-256 of the query or URL set.
- **Secrets** live only in `.env` (gitignored). `/health` exposes booleans only.

## Testing

`pytest backend` (48 tests, no keys needed) covers normalization, sentence splitting, quote verification (rejecting invented quotes and unknown URLs), score math, whole-word badges, the sample-run and sample-leads contracts, gap verification (invented quotes, unknown links, unseen dates), and the 503 with no keys. `npm run build` type-checks the frontend. `npm test` (in `frontend/`) covers the Money page's CSV reading, sorting rules, totals, tax dates and the accountant file.

## Roadmap

`backend/permits.py`: a Tavily search limited to City of Austin and Texas state domains → extract → Claude lists permits → `drop_unsourced()` keeps only permits cited from an extracted page (the guard is written, the search is a stub).
