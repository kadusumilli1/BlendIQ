# BlendIQ code flow

The source for the code flow diagram (`docs/architecture.tldr`, drawn with the tldraw MCP).
When a route, pipeline step or contract field changes, update this file and the diagram in the same commit.

## Parts

| Part | Where | Role |
|---|---|---|
| Browser app | `frontend/src` (React + Vite) | Onboarding form, workspace pages, saves the run in `localStorage` (`storage.ts`) |
| Money helper | `frontend/src/money.ts`, `components/Money.tsx` | Bank CSV read, sorted and totalled in the browser; nothing leaves it |
| API client | `frontend/src/api.ts` | One function per route; falls back to bundled `data/sample_*.json` |
| API server | `backend/main.py` (FastAPI) | Routes below; returns `503` when a key is missing |
| Contract | `backend/models.py` = `frontend/src/types.ts` = `data/sample_*.json` | `AnalyzeRequest` (website, business_type, neighborhood, city, state, voice) and every response |
| Search and read | `backend/tavily_pipeline.py` | Tavily search and extract, all through `_cached()` into `cache/` |
| Claude | `backend/llm.py: ask_json()` | Every model call; output validated against a Pydantic model; repeated requests answered from `cache/` |
| Model routing and spend | `backend/model_routes.py`, `backend/usage.py` | Model per task (Haiku or Sonnet, Opus only after a failed answer); spend log and daily cap (`429`); a refused or unreadable answer is a `502` |
| Checks in code | `analyzer.py`, `permits.verify_permits`, `leads`, `events`, `content` | Keep only quotes found word for word on the page they cite |

## Routes and flows

| Route | Page | Flow |
|---|---|---|
| `POST /api/analyze` | Today, Market Intelligence, Competitors, Strategy | `find_competitors` (search, Claude picks rivals, resolve homepages) → `extract_pages` (owner + rivals) → `analyzer.compare` (shared lines) → `compute_score` → `analyzer.rewrite` (Claude, voice) → `AnalyzeResponse` |
| `POST /api/find-customers` | Find Customers | in parallel: (1) with `business_name`, the owner's own reviews: `leads.reviews_for` (kept only if `is_own_listing`: the review URL spells exactly this name and city, same state) → `find_own` (Claude: complaints to fix, praise to keep) → verify quotes → `own`; (2) per competitor: `reviews_for` (quoted name + city on Yelp, Tripadvisor; same city) → `find_gaps` (Claude) → verify quotes → `add_pitches` (Claude) → `gaps`, `praise` |
| `POST /api/permits` | Compliance | `permits.search_pages` (`*.gov`, `*.us`; keep `.gov` or `.<state>.us`) → `read_pages` (extract) → `list_permits` (Claude) → `verify_permits` → `PermitsResponse` |
| `POST /api/permits/ask` | Compliance, "Planning something new?" | same as `/api/permits`, searches about the owner's question |
| `POST /api/content-plan` | Content Calendar, Today | `extract_pages` (owner site, cached) → Claude drafts 2 posts per day, each on one site sentence, avoiding the shared lines → `content.pick_posts` keeps the first per day whose fact is on the site, with no never-say word and no repeated fact or wording → `ContentPlanResponse` |
| `POST /api/events` | Community Events | two searches → extract → Claude lists events → verify quotes → `EventsResponse` |
| `GET /api/logo` | Topbar business logo | `site_logo.find_logo`: fetch homepage with curl (public hosts only) → best `<link rel=icon>` |
| `GET /api/sample-*` | Sample workspace | read `data/sample_*.json` |
| `GET /health` | Startup check | whether each key is set, never its value |
| none | Money | CSV file → `readStatement` → `categorize` (fixed rules) → `localStorage`; no request is made |

## External services

- Tavily: search and extract (key in `.env`).
- Anthropic Claude: through `ask_json()` only (key in `.env`).
- Business homepages: read by `site_logo` and `extract_pages`.
