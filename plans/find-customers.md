---
kind: plan
title: Find Customers
status: active
updated: 2026-12-12
---
Summary: A Workspace page that lists public posts from nearby people asking for this kind of business, each verified against the source page, with a reply draft in the owner's voice.
Goal: The owner opens Find Customers and sees real, linked local asks they can answer today.
Branch: p4-integration
Rules: Claude finds and writes, code decides · every lead links to its source · the app never posts for the owner · Tavily calls go through tavily_pipeline._cached() · Claude calls go through llm.ask_json()
Intent: "lets plan to build Find customers. search x or other sites we need to build find customers. think of the application we build as Business management platform to help businesses."
Not wanted: auto-posting or DMs · leads without a source link · scraping behind logins · a second onboarding

## Loop
1. Research sources (X via Grok, web via Tavily) · Cursor (auto)
2. Confirm brief and decisions · user
3. Build slice 1 (backend + contract) · Claude (sonnet/medium)
4. Build Find Customers page (Johnna, or PR she reviews) · Claude (sonnet/medium)
5. Review diff · Codex (gpt-5.5/high)

## Brief
- **Who:** the owner, between tasks, wants new customers without doing marketing.
- **Mode:** Operate. A scannable list, not a showcase.
- **Primary action:** open a lead's source, copy the reply draft, answer it themselves.
- **Proof on each card:** the exact ask quoted, where (subreddit / site), when, a link, and a "verified in page" mark.
- **States:** first visit (run search), loading (step list like AnalyzeProgress), empty ("no asks this month; widen to city"), error, sample data.
- **Range:** 0 to 15 leads; typical 3 to 8.
- **Untouched:** onboarding, existing pages, AnalyzeResponse.

## Pipeline
```mermaid
flowchart LR
  A[Tavily search\nlocal-intent queries] --> B[Tavily extract\ntop posts]
  B --> C[Claude: pick real local asks\nquote exact text]
  C --> D{Code checks}
  D -->|quote in page, URL from search,\nnot older than 12 months| E[Lead]
  D -->|fail| X[Dropped]
  E --> F[Claude: reply draft\nin owner voice]
  F --> G[badges_for: never-say / must-mention]
  G --> H[GET /api/find-customers -> page]
```

## Requirements
| ID | Requirement | Source |
|---|---|---|
| REQ-1 | When the owner runs Find Customers, the app searches public local-intent posts for their business type, neighborhood and city. | user |
| REQ-2 | When Claude proposes a lead, the app keeps it only if its quote appears in the extracted page and its URL came from the search results. | agent |
| REQ-3 | When a lead is shown, it carries the quoted ask, source site, date if known, and a link. | agent |
| REQ-4 | When a lead is shown, it offers a reply draft in the owner's voice with never-say and must-mention badges. | user |
| REQ-5 | When keys or network are missing, the page shows a bundled sample lead set. | agent |
| REQ-6 | When a competitor review on the web shows an unhappy customer, the app can list it as a switching lead. | user |
| REQ-7 | X results found by Grok appear as a labelled, separate source. | user |
| NOT-1 | The app never posts, replies, DMs or emails on the owner's behalf. | agent |
| NOT-2 | No lead appears without a working source link. | agent |

## Decisions
| ID | Decision | By |
|---|---|---|
| DEC-1 | Core output: live local asks + reply draft. | user |
| DEC-2 | Sources: Reddit + web via Tavily, X via Grok, Google/Yelp reviews. | user |
| DEC-3 | Plan, then one live slice. | user |
| DEC-4 | New endpoint and types (`FindCustomersRequest/Response`, `data/sample_leads.json`); `AnalyzeResponse` is untouched. | user (approved) |
| DEC-5 | New file `backend/leads.py`, owned by P4; it imports Kamal's `_cached()` and analyzer helpers without editing them. | user (approved) |
| DEC-7 | Page built by Claude (P4), not Johnna. | user |
| DEC-6 | The request reuses the saved run's `AnalyzeRequest` (website, type, neighborhood, city, voice), so no new form. | agent |

## Evals
| ID | REQ | Check | Method | Result |
|---|---|---|---|---|
| EVAL-1 | REQ-2 | A lead whose quote is not in the page is dropped | unit | not run |
| EVAL-2 | REQ-2 | A lead whose URL was not in search results is dropped | unit | not run |
| EVAL-3 | REQ-3, NOT-2 | Every lead in sample_leads.json has url, site, quote | unit (contract) | not run |
| EVAL-4 | REQ-4 | Reply drafts get badges from badges_for() | unit | not run |
| EVAL-5 | REQ-5 | /api/find-customers returns 503 with no keys; page falls back to sample | unit + browser | not run |
| EVAL-6 | REQ-1 | One live run for a real Austin café returns at least 1 verified lead | integration | not run |
| EVAL-7 | NOT-1 | No code path calls a post/send API | verifier diff | not run |

## Infrastructure
| Resource | Defined in | Applied by | Secrets |
|---|---|---|---|
| none new | .env.example | developer | ANTHROPIC_API_KEY, TAVILY_API_KEY |

## Observability
| Signal | Seen in | Eval |
|---|---|---|
| Leads kept vs dropped count | response `read_status.summary` | EVAL-1 |
| Missing key | 503 + /health booleans | EVAL-5 |

## Slices
### Slice 1: Verified local asks (tracer)
- Covers: REQ-1, REQ-2, REQ-3, REQ-5, NOT-1, NOT-2
- Model: Claude (sonnet/medium)
- Depends on: brief confirmed
- Files: backend/leads.py, backend/models.py, backend/main.py, backend/test_leads.py, frontend/src/types.ts, data/sample_leads.json
- [ ] Search: Tavily with include_domains (reddit.com, local forums) and queries like "{type} recommendation {neighborhood} {city}" · Claude (sonnet/medium) · EVAL-6 · revert commit
- [ ] verify_leads(): quote_in() + URL-in-results + date window · Claude (sonnet/medium) · EVAL-1, EVAL-2 · revert commit
- [ ] Contract + sample_leads.json + POST /api/find-customers · Claude (sonnet/medium) · EVAL-3, EVAL-5 · revert commit
### Slice 2: Find Customers page
- Covers: REQ-3, REQ-5
- Model: Claude (sonnet/medium)
- Depends on: Slice 1 contract
- Files: frontend/src/components/FindCustomers.tsx, frontend/src/App.tsx, frontend/src/nav.ts, frontend/src/api.ts (Johnna owns; PR she reviews)
- [ ] Video mock of the page before build · Claude (sonnet/medium) · user approves mock · discard mock
- [ ] Page: lead cards, source link, verified mark, states · Claude (sonnet/medium) · browser recording · revert commit
### Slice 3: Reply drafts in voice
- Covers: REQ-4
- Model: Claude (sonnet/medium)
- Depends on: Slice 1
- Files: backend/leads.py, backend/test_leads.py
- [ ] One Claude call drafts replies; badges_for() scores them · Claude (sonnet/medium) · EVAL-4 · revert commit
### Slice 4: Competitor switching leads
- Covers: REQ-6
- Model: Claude (sonnet/medium)
- Depends on: Slice 1
- Files: backend/leads.py
- [ ] Tavily search "{competitor} review" on public review pages; same verify rule · Claude (sonnet/medium) · unit test · revert commit
### Slice 5: X via Grok
- Covers: REQ-7
- Model: Cursor (auto)
- Depends on: Grok research result
- Files: data/x_leads.json
- [ ] Grok searches X; results saved as a labelled source · Cursor (auto) · user opens 3 links · delete file

### Spike results (2026-12-12, disposable)
- [x] Tavily search, include_domains reddit.com, time_range year · Claude · 0 results (3 query variants) · none
- [x] Reddit public search.json for r/Austin · Claude · HTTP 403 · none
- [x] Tavily general search "coffee shop recommendation East Austin reddit" · Claude · 8 results, all listicles/Yelp, no reddit · none
- [x] Tavily on tripadvisor.com · Claude · 8 competitor review pages with dated reviews (2017 to Jul 2026) · none
- Finding: live "local asks" are not reachable through Tavily; competitor reviews are.

### Open
- Can X posts be verified in code (Tavily extract of x.com)? unknown, waiting on Grok research
- Reddit and X are not reachable through Tavily (spike); which source carries local asks: unknown, waiting on Grok
- Does Johnna build Slice 2, or does P4 open a PR she reviews: unknown
- Do Google/Yelp terms allow extract of review pages via Tavily: unknown
