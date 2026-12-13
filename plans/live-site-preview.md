---
kind: plan
title: BlendIQ live site preview
status: active
updated: 2026-12-12
planner: multi-agent-planning
mode: sprint
---
Summary: By 14:05, the app shows the owner a live preview of their own site, rewritten in their voice, next to how they sound today.
Goal: at 14:05, demo "your site today" beside "your site, in your voice" on the saved run
Rules: demo before polish · no API contract change · freeze at 13:55 · submit by 14:15 · plan only until the user says start

## Loop
1. Build the tracer: live preview from the saved run · Claude (sonnet/high)
2. Restyle the page and write the demo script in parallel · Claude (sonnet/high), Claude (haiku/medium)
3. Integrate, build, test · Claude (opus/medium)
4. Smoke-test and rehearse · user

## Goal
- Outcome: after a run, the owner sees a live mini website built from their verified rewrites and styled by their tone words, beside their current lines and the sameness score.
- Tracer bullet: "Load saved run" renders the preview with Rosa's rewritten headline and a theme picked from "warm".
- Out of scope: generating a full multi-page site, publishing or hosting the preview, any change to `backend/models.py`, `types.ts` or `sample_run.json`, new dependencies.

## Existing state
- Fact: the backend returns `score`, `shared`, `rewrites` (each with `before`, `after`, `fact_used`, badges) and the owner's `voice`. `pytest backend` passed 11 tests at 13:05.
- Fact: the frontend is 331 lines: `App.tsx`, 4 components, `index.css`. "Load saved run" needs no keys.
- Fact: the working branch is `p4-integration`. PR #2 (roles) is open.
- Fact: `frontend/**` belongs to Johnna in `AGENTS.md`. Agents editing it needs the user's approval (see Decisions).
- Assumption: the demo runs on a laptop browser.
- Live run with real keys: unknown. Not yet observed.
- Submission format: unknown. The user has not said.
- Providers (observed 13:23): Claude, Codex, Grok Build and Antigravity are routable. OpenCode, fx, Kiro, Muse and Pi are disabled.
- Omitted models: Claude 10 omitted; searched "claude"; found none
- Omitted models: Grok Build 19 omitted; searched "grok"; found none
- Codex limit: unknown. No slice routes to Codex.

## Requirements
| ID | Requirement | Source |
|---|---|---|
| REQ-1 | When a run finishes, the app shows a live preview site built from the owner's rewrites | user |
| REQ-2 | The preview's look follows the owner's taste (tone words) | user |
| REQ-3 | The owner sees their current lines beside the preview, with the competitor comparison | user |
| REQ-4 | The team has a 3-minute demo script that works with no network | user |

## Decisions
| ID | Decision | By |
|---|---|---|
| DEC-1 | The preview is built in the browser from the existing response. No backend or contract change. Undo: delete `SitePreview.tsx` and its one line in `App.tsx` | agent |
| DEC-2 | Tone words pick one of 3 fixed themes (warm, bold, minimal) in code. No model call. Say so in the demo | agent |
| DEC-3 | Agents edit `frontend/**` on branch `p3-frontend-preview`, and Johnna reviews the PR. Needs the user's yes | user, open |

## Evals
| ID | REQ | Check | Method | Result |
|---|---|---|---|---|
| EVAL-1 | REQ-1 | "Load saved run" shows a preview whose headline contains "Rosa" and "since 2014" | browser | not run |
| EVAL-2 | REQ-2 | With tone word "warm" the preview uses the warm theme; changing it to "bold" changes the theme | browser | not run |
| EVAL-3 | REQ-3 | A Before/After toggle swaps the preview text between `before` and `after` lines | browser | not run |
| EVAL-4 | REQ-4 | A person who did not build it follows `DEMO.md` to the preview in under 3 minutes | human | not run |
| EVAL-5 | REQ-1 | `npm run build` has zero errors and `pytest backend` is green | command | not run |

## Design
- `SitePreview` takes the `AnalyzeResponse`. Hero headline = first rewrite's `after`. Body = the other rewrites. Chips = `voice.must_mention`. Footer = "Built from N facts on your own site".
- `themeFor(tone_words)` returns `warm`, `bold` or `minimal`. It sets CSS variables on the preview frame only.
- The Before/After toggle swaps `after` for `before` and shows the score: "40% of this sounds like your neighbors".
- Every line in the preview comes from a rewrite that code already verified. Nothing new is invented.

```mermaid
flowchart LR
  A[AnalyzeResponse] --> B[themeFor tone words]
  A --> C[rewrites before / after]
  B --> D[SitePreview]
  C --> D
  D --> E[Before / After toggle + score]
```

## Model selection policy
- Size: slices 1 and 2 are mid (UI work). Slice 3 is cheap (one doc). Slice 4 is mid (integration).
- Rule: the cheapest listed model and the lowest effort at or above that size, from the routing table (release 1.7.0).
- Tier source: `model-tiers.md`, AA Intelligence Index v5.0.2, read 2026-12-05.
- Omitted models: Claude 10 and Grok Build 19 were searched. None is routed.
- Codex capacity: the `Codex limit:` line in Existing state. No slice uses Codex.
- Barred as `tier unknown`: `gpt-6.3-astra` (new, not in Known models), `composer-2.5`, the 3 Antigravity Orchestrators.
- Sprint mode keeps one provider (Claude) to avoid start-up cost in a 40-minute window.

## Model assignment
| Slice | Goal | Agent | Model | Effort | Reviewer | Fallback |
|---|---|---|---|---|---|---|
| 1 | Live preview on the saved run | Claude | sonnet | high | Claude (sonnet/medium, fresh session) | Antigravity (gemini-4-neon/medium) |
| 2 | Page restyle around the preview | Claude | sonnet | high | Claude (sonnet/medium, fresh session) | Antigravity (gemini-4-neon/medium) |
| 3 | Demo script | Claude | haiku | medium | user | Claude (sonnet/medium) |
| 4 | Integrated build and smoke test | Claude | opus | medium | user | Claude (sonnet/high, fresh session) |

- Slice 1: the routing table's row for visual and UI work, with the Impeccable skill and a browser check.
- Slice 2: the same UI row; it only touches styles and the header.
- Slice 3: one short doc from a fixed outline is cheap work.
- Slice 4: the lead integrates because it built none of the slices.

## Slices
### Slice 1: tracer, live preview
- Goal: "Load saved run" shows a live mini site with the rewritten lines, a tone-based theme and a Before/After toggle
- Covers: REQ-1, REQ-2, REQ-3
- Model: Claude (sonnet/high)
- Review: Claude (sonnet/medium, fresh session)
- Fallback: Antigravity (gemini-4-neon/medium)
- Wave: 1 sequential
- Depends on: none
- Files: frontend/src/components/SitePreview.tsx, frontend/src/theme.ts, frontend/src/App.tsx
- Out of scope: backend/, data/, frontend/src/types.ts, frontend/src/index.css
- Accept: on the saved run, the preview headline contains "Rosa"; the toggle swaps to the "passionate about serving the best coffee" line; tone "bold" changes the theme. The theme picker is fixed code, not a model (mock-free, labeled in the demo)
- Verify: `cd frontend && npm run build` has zero errors. Then `npm run dev`, open http://127.0.0.1:5173, click "Load saved run", and check the three points in Accept
- State: PLANNED
- Evidence: none

### Slice 2: page restyle
- Goal: the page leads with the score and the preview, and reads well at phone width
- Covers: REQ-3
- Model: Claude (sonnet/high)
- Review: Claude (sonnet/medium, fresh session)
- Fallback: Antigravity (gemini-4-neon/medium)
- Wave: 2 parallel
- Depends on: slice 1
- Files: frontend/src/index.css, frontend/src/components/ScoreBanner.tsx
- Out of scope: frontend/src/components/SitePreview.tsx, frontend/src/App.tsx, backend/
- Accept: at 390px width nothing scrolls sideways, and the score and preview are visible without opening anything
- Verify: `cd frontend && npm run build` has zero errors. Then load the saved run at 390px width and check Accept
- State: PLANNED
- Evidence: none

### Slice 3: demo script
- Goal: `DEMO.md` gives the 3-minute pitch and the exact clicks on the saved run
- Covers: REQ-4
- Model: Claude (haiku/medium)
- Review: user
- Fallback: Claude (sonnet/medium)
- Wave: 2 parallel
- Depends on: slice 1
- Files: DEMO.md
- Out of scope: frontend/, backend/
- Accept: a person who did not build the app follows `DEMO.md` to the preview in under 3 minutes with no network
- Verify: Venessa follows `DEMO.md` once on the saved run and reports the time
- State: PLANNED
- Evidence: none

### Slice 4: integrate
- Goal: one branch holds slices 1 to 3, builds clean, and passes the smoke test
- Covers: REQ-1, REQ-4
- Model: Claude (opus/medium)
- Review: user
- Fallback: Claude (sonnet/high, fresh session)
- Wave: 3 integration
- Depends on: slices 1, 2 and 3
- Files: README.md
- Out of scope: backend/models.py, data/sample_run.json
- Accept: build and tests are green on `p3-frontend-preview`, and the README names the preview
- Verify: `.venv/bin/python -m pytest backend -q` is green and `cd frontend && npm run build` has zero errors
- State: PLANNED
- Evidence: none
- [ ] Smoke test: load the saved run, toggle Before/After, read the score · user · preview shows Rosa's line · revert the branch
- [ ] Merge the PR after Johnna reviews · user · PR merged before 13:55 · revert the merge commit

## Waves
- Wave 1 (13:25 to 13:40): slice 1.
- Wave 2 (13:40 to 13:50): slices 2 and 3 in parallel. Their files are disjoint.
- Wave 3 (13:50 to 13:55): slice 4. Freeze at 13:55. Rehearse and submit by 14:05.
- Critical path: slice 1, slice 2, slice 4.
- Cut order if late: slice 2 first, then the theme switch in slice 1. Never cut slice 3.

```mermaid
flowchart LR
  S1[1 preview] --> S2[2 restyle]
  S1 --> S3[3 demo script]
  S2 --> S4[4 integrate]
  S3 --> S4
```

## Usage
- Observed: all four routed models are listed for Claude. No quota number is shown by the host, so none is stated.
- At most 2 workers run at once (wave 2).

## Risks
- Johnna edits the same frontend files at the same time. Mitigation: tell her before the start; agents work on their own branch; she reviews the PR.
- The live run fails at the demo. Mitigation: the preview works on the saved run with no keys.
- Judges read "live website" as a full generated site. Mitigation: the script says "a preview built only from facts on your own site".
- 40 minutes is short for 4 slices. Mitigation: the cut order in Waves.

## Presentation
1. Hook (20 s): read three real competitor taglines aloud. "Which coffee shop is which? Nobody can tell."
2. Problem (20 s): a local owner cannot see that their site says what every neighbor says.
3. Demo (90 s): enter the site, the area and the owner's taste. Show the score: "40% sounds like your neighbors". Show one shared line with the competitor quotes. Flip the Before/After toggle on the live preview.
4. Trust (30 s): every quote is checked in code against the real page. Every rewrite cites a fact from the owner's own site. Tavily finds and reads the competitors.
5. Close (20 s): "BlendIQ: stop blending in." Then the ask.
- Use a real local business if the live run works by 13:50. Otherwise use the saved run and say so.

## First action
- Slice 1, owner Claude (sonnet/high), after the user answers the two questions under DEC-3.

## Model results
| Slice | Model | Effort | Result | Evidence |
|---|---|---|---|---|
| 1 | sonnet | high | not run | none |
| 2 | sonnet | high | not run | none |
| 3 | haiku | medium | not run | none |
| 4 | opus | medium | not run | none |

## Execution state
- planned 4 · running 0 · blocked 0 · reviewed 0 · verified 0 · integrated 0
- Nothing was launched. No worktree exists.
