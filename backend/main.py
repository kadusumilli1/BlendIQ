"""Person 4: FastAPI app wiring.

Run from the repo root:  uvicorn backend.main:app --reload --port 8000
"""
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend import analyzer, tavily_pipeline
from backend.models import AnalyzeRequest, AnalyzeResponse

ROOT = Path(__file__).resolve().parent.parent
SAMPLE_RUN = ROOT / "data" / "sample_run.json"
load_dotenv(ROOT / ".env")

app = FastAPI(title="BlendIQ", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {
        "ok": True,
        "anthropic_key": bool(os.getenv("ANTHROPIC_API_KEY")),
        "tavily_key": bool(os.getenv("TAVILY_API_KEY")),
    }


@app.get("/api/sample-run", response_model=AnalyzeResponse)
def sample_run() -> AnalyzeResponse:
    return AnalyzeResponse.model_validate(json.loads(SAMPLE_RUN.read_text()))


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze(req: AnalyzeRequest) -> AnalyzeResponse:
    missing = [k for k in ("ANTHROPIC_API_KEY", "TAVILY_API_KEY") if not os.getenv(k)]
    if missing:
        raise HTTPException(503, f"Missing {', '.join(missing)} in .env. Use 'Load saved run' meanwhile.")

    competitors, c1 = tavily_pipeline.find_competitors(req.business_type, req.neighborhood, req.website, req.city)
    pages, status, c2 = tavily_pipeline.read_sites(req.website, competitors)
    owner_text = pages.get(req.website, "")
    if not owner_text:
        raise HTTPException(422, f"Could not read the owner site {req.website} (empty or under 300 chars).")
    competitor_pages = {u: t for u, t in pages.items() if u != req.website}

    shared = analyzer.compare(req.website, owner_text, competitors, competitor_pages)
    sentences = analyzer.split_sentences(owner_text)
    rewrites = analyzer.rewrite(req.website, owner_text, shared, req.voice)

    return AnalyzeResponse(
        request=req,
        competitors=competitors,
        read_status=status,
        owner_sentence_count=len(sentences),
        score=analyzer.compute_score(sentences, shared),
        shared=shared,
        rewrites=rewrites,
        source="cache" if (c1 and c2) else "live",
    )
