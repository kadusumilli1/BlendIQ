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
| Steps 1-2 from the CLI | `.venv/bin/python -m backend.tavily_pipeline --website https://shop.com --type "coffee shop" --neighborhood "East Austin"` |
| Health check | `curl 127.0.0.1:8000/health` |

Optional `.env` setting: `BLENDIQ_MODEL` (default `claude-opus-5-5`).

## Team split

| Person | Owns | Branch |
|---|---|---|
| P1 Tavily | `backend/tavily_pipeline.py` (Find + Read) | `p1-tavily` |
| P2 Analyzer | `backend/analyzer.py` + tests (Compare + Rewrite + checks) | `p2-analyzer` |
| P3 Frontend | `frontend/` | `p3-frontend` |
| P4 Integrator | `backend/main.py`, `models.py`, `llm.py`, `data/`, docs, demo | `p4-integration` |

```bash
git checkout -b p1-tavily      # use your branch name
# work, run the checks in AGENTS.md, then
git push -u origin p1-tavily   # and open a PR into main
```

## Tavily MCP (optional, for coding agents)

`.mcp.json` registers the official Tavily MCP server for Claude Code in this repo. It reads `TAVILY_API_KEY` from your shell environment (not from `.env`):

```bash
export TAVILY_API_KEY=...      # add to ~/.zshrc to keep it
claude                         # approve the "tavily" project server when asked
```
