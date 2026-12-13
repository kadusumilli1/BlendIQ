# AGENTS.md: rules for humans and coding agents in this repo

Read `TECH_REQUIREMENTS.md` first. It is the spec.

## Secrets

- Keys live only in `.env` (gitignored). Copy `.env.example`. Never commit, print, log, or paste a key.
- `/health` reports only whether a key is set, never its value. Keep it that way.
- Before every commit: `git status` and `git diff --cached`. No `.env`, no `cache/`, no keys.

## File ownership (edit only your own files)

| Person | Files |
|---|---|
| P1+P2 Backend (Kamal) | `backend/tavily_pipeline.py`, `backend/analyzer.py`, `backend/test_analyzer.py` |
| P3 Frontend (Johnna) | `frontend/**` |
| Presentation (Venessa) | Slides and demo script (no code files) |
| P4 Integrator (Uma) | `backend/main.py`, `backend/models.py`, `backend/llm.py`, `backend/permits.py`, `backend/test_contract.py`, `data/`, docs |

- The API contract is `backend/models.py` = `frontend/src/types.ts` = `data/sample_run.json`. Change all three in one commit, through P4.
- Need something in another person's file? Ask them, or open a small PR they review.

## Code rules

- Claude finds and writes; code verifies. Never trust a model quote, URL, or score without a code check.
- All Claude calls go through `backend/llm.py: ask_json()`.
- All Tavily calls go through `tavily_pipeline._cached()` so reruns are free.
- No new dependencies without telling the team.
- When you change the request flow (a route, a pipeline step, an external service or a contract field), update `docs/ARCHITECTURE.md` and the diagram `docs/architecture.tldr` (drawn with the tldraw MCP) in the same commit.

## Git

- Branch per person: `p1-backend` (Kamal), `p3-frontend` (Johnna), `p4-integration` (Uma). Open PRs into `main`.
- Pull `main` often. Never force-push. Never rewrite shared history.

## Verify before you push

```bash
# from repo root
.venv/bin/python -m pytest backend -q        # all green
cd frontend && npm run build                 # zero errors
git status && git diff --cached              # no secrets, no .env, no cache/
```
