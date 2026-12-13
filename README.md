# BlendIQ

**Sounds like everyone else?** BlendIQ shows a local business which of its website lines say the same thing as nearby competitors, scores how generic it sounds (0-100), and rewrites those lines using only the business's own facts, in its own voice.

Built for Claude Community × Tavily Build Day, Track 2: Main Street. Spec: [TECH_REQUIREMENTS.md](TECH_REQUIREMENTS.md). Team rules: [AGENTS.md](AGENTS.md).

## Quickstart

Needs Python 3.11+ and Node 18+.

```bash
git clone https://github.com/kadusumilli1/BlendIQ.git && cd BlendIQ
cp .env.example .env            # then add your ANTHROPIC_API_KEY and TAVILY_API_KEY

# Backend (terminal 1, from repo root)
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
.venv/bin/uvicorn backend.main:app --reload --port 8000

# Frontend (terminal 2)
cd frontend && npm install && npm run dev     # http://127.0.0.1:5173
```

No keys yet? Start both servers and click **Load saved run**. It works without keys.

Keys: Anthropic key from [console.anthropic.com](https://console.anthropic.com) → API keys. Tavily key from [app.tavily.com](https://app.tavily.com).

## Commands

| What | Command |
|---|---|
| Backend tests (no keys needed) | `.venv/bin/python -m pytest backend -q` |
| Frontend build | `cd frontend && npm run build` |
| Frontend tests (Node 24) | `cd frontend && npm test` |
| Steps 1-2 from the CLI | `.venv/bin/python -m backend.tavily_pipeline --website https://shop.com --type "coffee shop" --neighborhood "East Austin"` |
| Health check | `curl 127.0.0.1:8000/health` |

Optional `.env` setting: `BLENDIQ_DAILY_BUDGET_USD` (default `2.00`). At the cap, new AI calls are refused with a plain message until midnight.

Each task has its own model in `backend/model_routes.py` (Haiku or Sonnet; Opus only when a cheaper answer fails). See today's spend with `.venv/bin/python -m backend.usage`. `BLENDIQ_MODEL` is no longer read.

After changing a route, `.venv/bin/python -m backend.check_routes` compares it with Opus on the sample shops. It uses your API key and stops near $0.60.

## Team split

| Person | Owns | Branch |
|---|---|---|
| P1+P2 Backend: Kamal | `backend/tavily_pipeline.py` (Find + Read), `backend/analyzer.py` + tests (Compare + Rewrite + checks) | `p1-backend` |
| P3 Frontend: Johnna | `frontend/` | `p3-frontend` |
| Presentation: Venessa | Slides, demo script, pitch rehearsal | none |
| P4 Integrator: Uma | `backend/main.py`, `models.py`, `llm.py`, `data/`, docs, keys, merges | `p4-integration` |

```bash
git checkout -b p1-backend     # use your branch name
# work, run the checks in AGENTS.md, then
git push -u origin p1-backend   # and open a PR into main
```

## Tavily MCP (optional, for coding agents)

`.mcp.json` registers the official Tavily MCP server for Claude Code in this repo. It reads `TAVILY_API_KEY` from your `.env`, so the app and the MCP server share one key. Start `claude` in the repo root and approve the "tavily" project server when asked.
