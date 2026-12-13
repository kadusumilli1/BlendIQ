---
kind: plan
title: AI cost control, look and feel, and the business-hub roadmap
status: active
updated: 2026-12-13
planner: multi-agent-planning
mode: standard
---
Summary: AI calls now run on Haiku or Sonnet under a daily cap, and BlendIQ has a new first screen, a Today home and a first Money page.
Goal: each AI task runs on the cheapest model that passes its check, and spend can never exceed a daily cap
Rules: paid API use only as approved · never merge without a yes · AGENT_FINISHED is not VERIFIED

## Loop
1. Route models, cap spend, check quality · Claude
2. Build the first screen, Today and Money · Claude
3. Review each part in a second model family · Antigravity
4. Read the pull request and merge it · user

## Waiting on you
- [ ] Read pull request 4 (github.com/kadusumilli1/BlendIQ/pull/4) and say whether to merge it into main · user · open the pull request · close it, main is unchanged
- [ ] Try the Money page with a real bank export · user · add the file on the Money page · press Delete bank data

## Goal
- Outcome 1: a call uses Opus only after Haiku and Sonnet both return an unusable answer.
- Outcome 2: the owner of BlendIQ can see spend per task and set a hard daily cap.
- Outcome 3: a visitor sees proof before being asked for anything; an owner sees what to do today.
- Tracer bullet: slice 1 (route table → `ask_json` → usage log).
- Out of scope: accounts, database, filing taxes, deployment. They are later phases.

## Existing state
As observed before the work, on 2026-12-13:

- Fact: `backend/llm.py` sends every call to `claude-opus-5-5` unless `BLENDIQ_MODEL` is set. No effort is set, no usage is recorded, answers are not cached.
- Fact: Tavily results are cached in `cache/`; Claude answers are not, so every rerun pays again.
- Fact: one analysis makes 1 competitor pick + up to 5 comparisons + 1 rewrite call per 2 shared lines. Find Customers makes up to 11 calls. Permits, events and posts make 1 each.
- Fact: SDK `anthropic` 2.20.0 `messages.parse` accepts `output_config` (effort).
- Fact: 41 saved web pages have a median of about 4,300 characters (largest about 28,000), so prompts are small.
- Fact: `.env.example` was not read (permission denied). Whether your `.env` sets `BLENDIQ_MODEL`: unknown.
- Fact: the app has no login and no rate limit. It runs on 127.0.0.1 only.
- Real dollars per run today: unknown (nothing records tokens).
- Claude models in T3 Code (observed 2026-12-13): claude-opus-5-5, claude-sonnet-5-5, claude-haiku-5-5, claude-fable-5-2.
- Antigravity (observed): routable; gemini-4-neon, gemini-4-carbon, gemini-4-hydrogen, claude-opus-5-5, claude-sonnet-5-5; quota 100% left (`agy -p "/usage"`).
- Codex and Grok Build (observed): routable. Not used in this plan.
- Omitted models: claudeAgent 10 omitted; searched claude; found none
- Omitted models: cursor 19 omitted; searched claude; found none

## Requirements
| ID | Requirement | Source |
|---|---|---|
| REQ-1 | When the app calls Claude, it takes model and effort from one table keyed by task | user |
| REQ-2 | When a call finishes, the app records task, model, tokens and cost, and no prompt text | agent |
| REQ-3 | When today's spend reaches the cap, the app refuses new calls and says why | user |
| REQ-4 | When the same request was answered before, the app reuses the answer (not for new posts) | agent |
| REQ-5 | When a cheaper model replaces Opus, it keeps at least 90% of the verified shared lines on saved pages | agent |
| REQ-6 | When a visitor has no saved business, the first screen shows a real example and one website field | agent |
| REQ-7 | When an owner opens the app, the home lists at most 3 next actions, each with its source | agent |
| REQ-8 | When an owner adds a bank CSV, the app shows spending by type, a tax set-aside, due dates and a file for an accountant | user |
| NOT-1 | The app never says it replaces an accountant or files taxes | agent |
| NOT-2 | No invented testimonials, customer counts or results | user |

## Decisions
| ID | Decision | By |
|---|---|---|
| DEC-1 | Route by the answer schema name, so other people's files do not change | agent |
| DEC-2 | Haiku for picking and extracting, Sonnet for writing and permits; Opus only if and only if required | user |
| DEC-3 | Remove `BLENDIQ_MODEL`: one stale value in `.env` sends everything to Opus | agent |
| DEC-4 | Money features prepare records and reminders; a licensed person files | user |
| DEC-5 | Keep the Paint Chip design language; change what the first screens show | agent |
| DEC-6 | Bank lines are sorted by fixed rules in the browser and sent nowhere | user |
| DEC-7 | Daily AI cap defaults to $2.00 | agent |
| DEC-8 | Build the Money page's first piece now, ahead of accounts | user |

## Evals
| ID | REQ | Check | Method | Result |
|---|---|---|---|---|
| EVAL-1 | REQ-1 | Every schema passed to `ask_json` has a route; an unknown one raises | unit | pass 2026-12-13, `backend/test_llm.py` |
| EVAL-2 | REQ-2 | A fake call writes one usage line with the right cost and no prompt | unit | pass 2026-12-13, `backend/test_llm.py` |
| EVAL-3 | REQ-3 | With spend at the cap, a route returns 429 with a plain message | unit | pass 2026-12-13, `backend/test_llm.py` |
| EVAL-4 | REQ-4 | The second identical call makes no API request | unit | pass 2026-12-13, `backend/test_llm.py` |
| EVAL-5 | REQ-5 | Routed models against Opus on the sample shops | integration | pass 2026-12-13, both 6 of 6 pairs, none extra, `backend/check_routes.py`; permits and real pages not compared |
| EVAL-6 | REQ-6 | First screen at 390px and 1280px | browser | pass 2026-12-13, screen recording |
| EVAL-7 | REQ-7 | Home shows 3 actions | browser | pass 2026-12-13, screen recording; actions open the feature, not the source page |
| EVAL-8 | NOT-1, NOT-2 | Read all new copy | human | not run |
| EVAL-9 | REQ-8 | CSV reading, sorting, totals, tax dates, export | unit | pass 2026-12-13, `frontend/tests/money.test.ts` |

## Design

### Route table (`backend/model_routes.py`)
| Schema (task key) | Used for | Model | Effort | Saved answer reused |
|---|---|---|---|---|
| `_CandidatePick` | pick competitors | claude-haiku-5-5 | low | yes |
| `SharedList` | find shared lines | claude-haiku-5-5 | high | yes |
| `RewriteList` | rewrite lines | claude-sonnet-5-5 | low | yes |
| `GapList` | read reviews | claude-haiku-5-5 | medium | yes |
| `PitchList` | short pitches | claude-haiku-5-5 | medium | yes |
| `EventList` | local events | claude-haiku-5-5 | medium | yes |
| `PermitList` | permits | claude-sonnet-5-5 | medium | yes |
| `PostList` | social posts | claude-sonnet-5-5 | low | no |

Every call may use up to 16,000 output tokens; a lower limit would cut answers and force a costlier retry.

| Price per million tokens | Input | Output | Against Opus |
|---|---|---|---|
| claude-opus-5-5 (today) | $4.00 | $20.00 | 1x |
| claude-sonnet-5-5 | $2.00 | $10.00 | one half |
| claude-haiku-5-5 (prompts up to 100K) | $0.10 | $0.50 | one fortieth |

### Rules
1. All Claude calls go through `ask_json()`.
2. Every task has a route. There is no default model.
3. Every route sets an effort.
4. No route starts on Opus. Fable is never used.
5. An unusable answer moves up one model (Haiku, Sonnet, Opus), and every try is logged.
6. Code checks still decide what is true. A cheaper model never skips them.
7. Sonnet routes opt into the API's refusal fallback; the log records the model that answered.
8. No public deployment without login and a rate limit. Otherwise anyone can spend your money.

### Contracts
`ask_json(prompt, schema, system="") -> schema` keeps its signature. The route comes from `schema.__name__`.

Usage line, one per call, appended to `cache/usage.jsonl` (gitignored):

```json
{"ts": "2026-12-13T18:00:00Z", "task": "SharedList", "model": "claude-haiku-5-5", "served_model": "claude-haiku-5-5",
 "effort": "high", "input_tokens": 0, "output_tokens": 0, "cache_read_tokens": 0, "cache_write_tokens": 0,
 "cost_usd": 0.0, "cached": false, "stop_reason": "end_turn", "request_id": "req_..."}
```

| Contract | Shape |
|---|---|
| Daily cap | env `BLENDIQ_DAILY_BUDGET_USD`, default 2.00, counted per server day |
| Over the cap | HTTP 429 `{"detail": "Daily AI budget of $2.00 reached. Saved results still work. It resets at midnight."}` |
| Saved answer key | hash of model, effort, system, prompt and schema; kept 7 days in `cache/` |
| Truncated, unusable or refused | HTTP 502 with a plain message; never a partial result |
| Spend report | `python -m backend.usage` prints today's calls and cost per task |

Parallel calls already in flight can pass the cap by their own cost.

### Look and feel
| Screen | Change | Why owners care |
|---|---|---|
| First screen (no business yet) | One sentence, one website field, and a real side-by-side example under it | They see value before typing anything |
| Home, renamed "Today" | Up to 3 actions, ranked, each with a source and one button | Busy owners want to know what to do, not read a dashboard |
| Menu | Today, then Customers, Marketing, Legal, Money and Your business | Matches how an owner thinks about the shop |
| Style | Keep paper background, slate ink, paint chips, Schibsted Grotesk | Already approved and recognisable |
| Words | Plain words, no AI names, no "platform" talk | Trust |

### Roadmap to "one place to run the business"
| Phase | What the owner gets | Needs first | Cannot promise |
|---|---|---|---|
| 1. Cost control (slices 1 to 3) | Same features, much lower cost per run | nothing | a dollar figure before slice 1 logs real use |
| 2. First screen and Today (slices 4, 5) | Clear value and daily habit | approved mock | more customers; measure it |
| 3. Accounts and database | Data on any device, safe logins | your yes (auth is a risk decision) | nothing until built |
| 4. Money helper | Built: bank CSV upload, sorting, tax set-aside, due dates, accountant export. Left: budget, cash view | phase 3 for the rest | filing or tax advice |
| 5. Manager helper | Weekly task list, reminders, review reply drafts, content calendar | phase 3 | acting for the owner: the app drafts, the owner sends |

- E-filing returns for other people needs IRS authorization as an e-file provider ([Publication 3112](https://irs.gov/pub/irs-access/p3112_accessible.pdf)). Sales tax rules differ by state.
- So the honest pitch is "walk into your accountant ready and pay for fewer hours", not "no accountant needed".

## Model selection policy
- Size: slices 1 to 6 are mid (clear spec, tests or a browser check).
- Tier source: `model-tiers.md` routing table, release 1.7.0.
- Omitted models: searched "claude" as listed in Existing state.
- Codex capacity: no row uses Codex.
- The lead built every slice itself, because the parts were short and shared files. Reviews ran in a second model family.
- This section is about the builders. The route table in Design routes the app's own calls.

## Model assignment
| Slice | Goal | Agent | Model | Effort | Reviewer | Fallback |
|---|---|---|---|---|---|---|
| 1 | Route table and usage log | Claude | sonnet | medium | Antigravity (gemini-4-neon/medium) | Claude (opus/medium) |
| 2 | Budget cap and saved answers | Claude | sonnet | medium | Antigravity (gemini-4-neon/medium) | Claude (opus/medium) |
| 3 | Quality check of cheaper models | Claude | sonnet | medium | Antigravity (gemini-4-neon/medium) | Claude (opus/medium) |
| 4 | New first screen | Claude | sonnet | high | Antigravity (gemini-4-neon/medium) | Claude (opus/medium) |
| 5 | Today home | Claude | sonnet | high | Antigravity (gemini-4-neon/medium) | Claude (opus/medium) |
| 6 | Money page, first piece | Claude | sonnet | high | Antigravity (gemini-4-neon/medium) | Claude (opus/medium) |

- Slice 1: scoped code with tests.
- Slice 2: it guards money.
- Slice 3: a small script with a numeric result.
- Slice 4: visual work.
- Slice 5: visual work.
- Slice 6: it handles private bank data.

## Slices
### Slice 1: route table and usage log
- Goal: Every AI call has a named model and a cost record
- Wave: 1 sequential
- Model: Claude (sonnet/medium)
- Review: Antigravity (gemini-4-neon/medium)
- Fallback: Claude (opus/medium)
- Accept: Each schema has a route; each call writes one cost line
- Covers: REQ-1, REQ-2
- Depends on: none
- Files: backend/model_routes.py, backend/llm.py, backend/usage.py, backend/test_llm.py, README.md, TECH_REQUIREMENTS.md, docs/
- Verify: `.venv/bin/python -m pytest backend -q`
- State: VERIFIED
- Evidence: 84 tests passed; commits 62dc5e1, e837b9b
- [x] Route table, usage log and tests · Claude · 84 tests passed · revert the commits

### Slice 2: budget cap and saved answers
- Goal: Spend stops at a daily cap and repeat questions are free
- Wave: 2 sequential
- Model: Claude (sonnet/medium)
- Review: Antigravity (gemini-4-neon/medium)
- Fallback: Claude (opus/medium)
- Accept: At the cap a route returns 429; a repeat call makes no request
- Covers: REQ-3, REQ-4
- Depends on: slice 1
- Files: backend/llm.py, backend/main.py, backend/test_llm.py, docs/ARCHITECTURE.md
- Verify: `.venv/bin/python -m pytest backend -q`
- State: VERIFIED
- Evidence: 84 tests passed; built with slice 1 in commit 62dc5e1
- [x] Cap, 429 message and saved answers · Claude · 84 tests passed · revert the commits

### Slice 3: quality check of cheaper models
- Goal: Know whether the cheaper models lose anything
- Wave: 3 sequential
- Model: Claude (sonnet/medium)
- Review: Antigravity (gemini-4-neon/medium)
- Fallback: Claude (opus/medium)
- Accept: Routed models find the same pairs as Opus on the sample shops
- Covers: REQ-5
- Depends on: slice 1
- Files: backend/check_routes.py, README.md, docs/TECHNICAL.md
- Verify: `.venv/bin/python -m backend.check_routes` (paid)
- State: VERIFIED
- Evidence: live run 2026-12-13, $0.071 in total; commit 503b33f
- [x] Compare the routed models with Opus · Claude · 6 of 6 pairs on both · no change to routes

### Slice 4: new first screen
- Goal: A visitor knows what to type on the first screen
- Wave: 4 sequential
- Model: Claude (sonnet/high)
- Review: Antigravity (gemini-4-neon/medium)
- Fallback: Claude (opus/medium)
- Accept: Website field visible without scrolling at 390px
- Covers: REQ-6
- Depends on: slice 1
- Files: frontend/src/components/Onboarding.tsx, frontend/src/index.css
- Verify: `cd frontend && npm run build` and a browser recording
- State: VERIFIED
- Evidence: build passed; recording; Antigravity review; commit 56c3eab
- [x] First screen from the mock · Claude · recorded at 390px and 1280px · revert the commit

### Slice 5: Today home
- Goal: The home says what to do next
- Wave: 5 sequential
- Model: Claude (sonnet/high)
- Review: Antigravity (gemini-4-neon/medium)
- Fallback: Claude (opus/medium)
- Accept: Three actions on the home, no sideways scroll at 390px
- Covers: REQ-7
- Depends on: slice 4
- Files: frontend/src/components/Overview.tsx, frontend/src/components/Sidebar.tsx, frontend/src/components/ScoreBanner.tsx, frontend/src/nav.ts, frontend/src/index.css
- Verify: `cd frontend && npm run build` and a browser recording
- State: VERIFIED
- Evidence: build passed; recording; Antigravity review, finding fixed in 1f00249; commit db27b3c
- [x] Today home and grouped menu · Claude · recorded at 390px and 1280px · revert the commit

### Slice 6: Money page, first piece
- Goal: An owner can hand a sorted file to an accountant
- Wave: 6 sequential
- Model: Claude (sonnet/high)
- Review: Antigravity (gemini-4-neon/medium)
- Fallback: Claude (opus/medium)
- Accept: Totals match the sample file; the file exports
- Covers: REQ-8
- Depends on: slice 5
- Files: frontend/src/money.ts, frontend/src/components/Money.tsx, frontend/src/storage.ts, frontend/src/App.tsx, frontend/src/nav.ts, frontend/src/index.css, frontend/tests/money.test.ts, frontend/package.json, README.md, docs/
- Verify: `cd frontend && npm test && npm run build`
- State: VERIFIED
- Evidence: 16 tests and build passed after review fixes; commits 99837c6, 1f00249
- [x] Bank CSV, sorting, set-aside, dates, export · Claude · 16 tests passed · revert the commit

## Extra asked by the user
- The camera badge on the logo shows only on hover or keyboard focus: commit 0771145, seen in the browser.

## Open, not in this work
- `docs/architecture.tldr` is not updated: this client cannot draw on the tldraw canvas.
- Competitor search can still return big brand sites such as crossfit.com (`backend/tavily_pipeline.py`, a teammate's file).
- A paid Google reviews key is not used.
- `DESIGN.md` is not written.

## Waves
- The lead built one slice at a time, so wave N is slice N.
- Critical path: slice 1, slice 4, slice 5, slice 6.

## Usage
- Live API spend for the check: $0.071 of the $1 approved.
- App API spend from now on: `python -m backend.usage`.

## Risks
| Risk | Mitigation |
|---|---|
| Haiku misses shared lines on real pages; the check used small sample shops | Compare on your own run; raise the route if lines are missed |
| Rewrites add small promises the site did not make (Sonnet and Opus both did) | Read each rewrite before publishing |
| A saved answer hides fresh results | 7-day limit; new posts are never reused |
| Owners trust a tax figure as advice | Labelled a savings figure; nothing is filed |
| A sorting rule files a bank line wrongly | Owner can change every line; unknown lines stay out of totals |
| Bank lines stay in a shared browser | A Delete button; "Start over" also removes them |

## First action
- You read the pull request.

## Model results
| Slice | Model | Effort | Result | Evidence |
|---|---|---|---|---|
| 1 | sonnet | medium | VERIFIED | 84 tests; Antigravity review of 62dc5e1 |
| 2 | sonnet | medium | VERIFIED | 84 tests; Antigravity review of 62dc5e1 |
| 3 | sonnet | medium | VERIFIED | live run output, 2026-12-13 |
| 4 | sonnet | high | VERIFIED | build, recording, Antigravity review |
| 5 | sonnet | high | VERIFIED | build, recording, Antigravity review |
| 6 | sonnet | high | VERIFIED | 16 tests and build after review fixes |

## Execution state
- planned 0 · running 0 · blocked 0 · reviewed 6 · verified 6 · integrated 0
- Pull request 4 open: branch p4-unslop-ui at 1f00249, main at 03af845, not merged.
- The review fixes in 1f00249 were not reviewed a second time.
- Drift check 2026-12-13T07:40Z: finding — some changed files were missing from slice Files lists (docs, App.tsx, nav.ts, ScoreBanner.tsx, tests) — lists corrected; no unrequested feature or dependency.
- Drift check 2026-12-13T07:41Z: finding (second reader, Antigravity gemini-4-neon/low) — an old test count and an old menu list — corrected; no out-of-scope change. Recordings and live spend not re-run.
