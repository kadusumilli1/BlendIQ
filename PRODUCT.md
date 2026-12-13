# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Owners of independent Main Street businesses (cafés, bakeries, salons, boutiques, gyms) in Austin. They run the shop themselves, have no marketing agency, and check the app between other work.

## Product Purpose
BlendIQ is a business management platform for small local businesses. It started as a sameness checker (how generic the website sounds next to nearby competitors, plus rewrites in the owner's voice) and grows into a workspace: market intelligence, competitors, marketing strategy, content calendar, and Find Customers. Success: the owner leaves each visit with a concrete next action that is grounded in real, linked sources.

## Positioning
Claude finds and writes; plain code decides what is true. Every quote, lead, score and badge the owner sees is checked by unit-tested code against fetched page text, and links to its source. Competing AI marketing tools generate claims; BlendIQ shows evidence.

## Operating Context
- Tavily searches and extracts the web; Claude compares and writes; FastAPI backend, React + Vite frontend.
- The workspace is one onboarded business, saved in the browser.
- Built for the Claude Community × Tavily Build Day, Track 2 (Main Street). The demo must work from saved data with no keys.

## Capabilities and Constraints
- Live today: onboarding, sameness score, side-by-side quotes, rewrites with voice badges, week content plan, Find Customers (competitor-review gaps), Compliance (sourced permits), Community Events.
- Not built: Social Media Studio, AI Assistant.
- The API contract is mirrored in `backend/models.py`, `frontend/src/types.ts` and `data/sample_*.json`; changes go through the integrator in one commit.
- The app never posts, messages or emails on the owner's behalf. The owner acts; the app drafts.

## Brand Commitments
- Name: BlendIQ. The owner's own voice (tone words, never-say, must-mention) governs every generated line.
- The UI never names Claude or Tavily. Design language "Paint Chip": paper rail, slate ink (#22323a) for actions, one fixed paint-chip colour per competitor shown only as swatches, Schibsted Grotesk (decided 2026-12-12).

## Evidence on Hand
- `data/sample_run.json`: a fictional sample run on `.example` domains.
- No real customers, testimonials or usage numbers exist. Do not invent them.

## Product Principles
1. Show the source: every claim links to the page it came from.
2. Code decides: model output is filtered by deterministic checks before display.
3. The owner's voice, not ours.
4. One clear next action per screen.
5. The demo never dies: every page has a saved-data fallback.
