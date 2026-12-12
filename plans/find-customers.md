---
kind: plan
title: Find Customers
status: active
updated: 2026-12-12
---
Summary: A Workspace page that reads public reviews of nearby competitors, lists what their customers complained about (each quote verified and linked), and drafts how the owner can answer it.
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

## Parallel build (2026-12-12, submit deadline)
- Lead: Claude (opus/medium) wired the contract first (d6bcb41) so builders touch disjoint files.
- [x] Speed: Find Customers 28s -> 9.8s (a7f005f); analyze rewrite 10.1s -> 5.2s (5d7ee06) · Claude (opus/medium) · timed runs · git revert
- [x] Codex review fixes, 5 issues (858c151) · Claude (opus/medium) · 21 tests · git revert
- [x] A: competitor discovery fix · Antigravity (gemini-4-hydrogen/medium) · real competitor homepages resolved, cherry-picked f92e06d + 0274ebe · git revert
- [x] B: Compliance page · Claude (sonnet/high) · 14 verified permits on 4 official pages, seen in browser (a2076a3) · git revert
- [x] C: Community Events page · Cursor (auto) · 6 verified events on 2 pages, seen in browser (c9445dd, 3e66e4e) · git revert
- [x] Integrate A+B+C, browser check, Codex CLI (gpt-6.1-sol/high) review · Claude (opus/medium) · 51 tests pass, build clean; review 2 fixes in 528d3a8; event cache expiry left open · git revert

## Execution state
- Branch p4-integration at 3cb9b21 before push. 51 backend tests pass; frontend build clean (both run 2026-12-12 after 528d3a8).
- Timings and browser checks were seen by the lead in earlier turns; not re-run in this check.
- Drift check 2026-12-12T20:53Z (Claude opus/medium): clean. Kamal's files edited with Uma's OK; frontend pages built per "you build the page".
- Drift check ≤2026-12-12T20:54Z (Codex gpt-6.1-sol/medium, second reader; time derived from commit 7ee213b at 20:54:32Z, not measured): finding: timing, browser and agent-provenance claims have no evidence it could re-run. Fix: marked them lead-observed above; commits, sample counts (14 permits/4 pages, 6 events/2 pages) and 51 tests confirmed.
- Drift check 2026-12-12T20:57Z (Claude opus/medium): finding: (1) the line above has an invented time; date -u was not run and commit 7ee213b (14:54:32-06:00) holds it, so it was at or before 20:54Z; (2) f198b87 (praise when no complaints, same-city review pages, contract fields Gap.kind and praise) has no Requirement, Decision or Changes row; (3) stale status: EVAL-7 still says pending although a grep of backend/ finds only FastAPI route decorators, and slice items for verify, contract and drafts are unchecked though shipped. Fix: handed to a new thread.
- Drift check 2026-12-12T21:00Z (Claude opus/medium): clean. Fixed the 3 findings above: time marked ≤20:54Z from commit 7ee213b; f198b87 recorded as REQ-8, DEC-10, EVAL-8, CR-1 (pending user); EVAL-7 pass by grep; verify, contract and reply-draft items checked against leads.py and test_leads.py. 53 passed at f198b87.
- Drift check 2026-12-12T21:01Z (Codex gpt-6.1-sol/medium, second reader): finding: (1) EVAL-7 counts were wrong (grep gives 5 decorators + 6 test-client posts, not 4 + 4; another session is changing main.py and test_permits.py uncommitted); (2) REQ-8 said praise shows only when there are no complaints, but leads.py collects and shows it beside complaints; (3) pytest could not run in its read-only sandbox, so 53 passed and the live, browser and provenance receipts are unverifiable to it. Confirmed: 7ee213b time 20:54:32Z, f198b87 scope and stat, verify_gaps and add_pitches behavior. Fix: EVAL-7 counts and REQ-8, DEC-10, CR-1 wording corrected by Claude after this check.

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
| REQ-8 | The page shows up to 2 verified praises per competitor beside any complaints, so it is not empty when there are none, and only review pages whose URL names the city are read. | agent |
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
| DEC-8 | Slice 1 pivots to competitor gaps (reviews) because Reddit/X are unreachable via Tavily. | user |
| DEC-9 | Pitch must directly solve the complaint, else empty (shipping beans does not fix parking). | agent |
| DEC-10 | Show verified praise (Gap.kind = praise, FindCustomersResponse.praise) beside complaints, so a business with only happy competitor reviews still sees something; keep only review pages whose URL names the city. Taken after the user said the page had nothing to show for a chiropractor. Commit f198b87. | agent |
| DEC-6 | The request reuses the saved run's `AnalyzeRequest` (website, type, neighborhood, city, voice), so no new form. | agent |

## Evals
| ID | REQ | Check | Method | Result |
|---|---|---|---|---|
| EVAL-1 | REQ-2 | A lead whose quote is not in the page is dropped | unit | pass 2026-12-12, test_invented_quote_is_dropped |
| EVAL-2 | REQ-2 | A lead whose URL was not in search results is dropped | unit | pass 2026-12-12, test_unknown_link_falls_back_to_the_fetched_page_and_unseen_date_is_cleared |
| EVAL-3 | REQ-3, NOT-2 | Every lead in sample_leads.json has url, site, quote | unit (contract) | pass 2026-12-12, test_sample_leads_match_schema_and_rules |
| EVAL-4 | REQ-4 | Reply drafts get badges from badges_for() | unit | pass 2026-12-12, test_sample_leads_match_schema_and_rules (badges == badges_for) |
| EVAL-5 | REQ-5 | /api/find-customers returns 503 with no keys; page falls back to sample | unit + browser | pass 2026-12-12, test_sample_leads_endpoint_and_503_without_keys |
| EVAL-6 | REQ-1 | One live run for a real Austin café returns at least 1 verified lead | integration | pass 2026-12-12, live run: 5 of 5 competitors read, 8 gaps verified, 28s; recording f7bdf617-...-mp4 |
| EVAL-7 | NOT-1 | No code path calls a post/send API | verifier diff | pass 2026-12-12, `grep -rnE "requests\.post\|httpx\.post\|send_message\|smtp\|\.post\(" backend --include=*.py`: 11 hits at 21:01Z: 5 FastAPI route decorators in main.py plus 6 FastAPI TestClient calls to the app's own routes in tests; no outbound post/send matched |
| EVAL-8 | REQ-8 | Praise survives verification with its kind; review pages outside the city are dropped | unit | pass 2026-12-12, test_review_page_must_name_the_city, test_praise_keeps_its_kind_through_verification (test_leads.py 11 passed) |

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
- [x] (replaced by DEC-8) Search: Tavily with include_domains (reddit.com, local forums) and queries like "{type} recommendation {neighborhood} {city}" · Claude (sonnet/medium) · EVAL-6 · revert commit
- [x] (built as verify_gaps, DEC-8) verify_leads(): quote_in() + URL-in-results + date window · Claude (sonnet/medium) · EVAL-1, EVAL-2: backend/leads.py verify_gaps checks quote_in, link is the fetched page or printed on it, date kept only if printed on the page (no date window); test_invented_quote_is_dropped and test_unknown_link_falls_back... pass · revert commit
- [x] Contract + sample_leads.json + POST /api/find-customers · Claude (sonnet/medium) · EVAL-3, EVAL-5: main.py POST /api/find-customers; test_sample_leads_match_schema_and_rules and test_sample_leads_endpoint_and_503_without_keys pass · revert commit
### Slice 1 as built: competitor gaps
- [x] collect_reviews + verify_gaps + add_pitches in backend/leads.py · Claude (opus) · 18 tests pass; live run 8 gaps · revert b317af5
- [x] Contract: models.py = types.ts = sample_leads.json; POST /api/find-customers, GET /api/sample-leads · Claude (opus) · test_leads.py green · revert b317af5
- [x] Page: FindCustomers.tsx, start, loading, list, empty, error, sample · Claude (opus) · browser recording at 1280px and 390px, no horizontal scroll · revert b317af5
- [ ] Review the page in the live preview · user · open Find Customers at http://127.0.0.1:5173 · revert b317af5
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
- [x] One Claude call drafts replies; badges_for() scores them · Claude (sonnet/medium) · EVAL-4: backend/leads.py add_pitches makes one ask_json call and sets badges_for(pitch, voice); test_sample_leads_match_schema_and_rules checks badges == badges_for; add_pitches itself has no unit test (it calls Claude) · revert commit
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
- Reddit and X are not reachable through Tavily (spike); X via Grok stays slice 5: unknown, waiting on Grok
- Kamal's competitor search returned 0 competitors for desnudocoffee.com (listicle results); Find Customers needs competitors: unknown fix, his file
- Does Johnna build Slice 2, or does P4 open a PR she reviews: unknown
- Do Google/Yelp terms allow extract of review pages via Tavily: unknown

## Changes
| ID | Date | Change | Affects | Approved |
|---|---|---|---|---|
| CR-1 | 2026-12-12 | Add verified praise beside complaints; same-city review pages only; contract fields Gap.kind and FindCustomersResponse.praise (commit f198b87) | REQ-8, DEC-10, EVAL-8, contract | user 2026-12-12 |
