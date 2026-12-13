"""Person 4: FastAPI app wiring.

Run from the repo root:  uvicorn backend.main:app --reload --port 8000
"""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend import analyzer, content, events, leads, llm, permits, site_logo, tavily_pipeline, usage
from backend.models import (
    AnalyzeRequest, AnalyzeResponse, ContentPlanRequest, ContentPlanResponse, EventsResponse, FindCustomersRequest, FindCustomersResponse,
    PermitQuestion,
    PermitsResponse,
)

ROOT = Path(__file__).resolve().parent.parent
SAMPLE_RUN = ROOT / "data" / "sample_run.json"
SAMPLE_LEADS = ROOT / "data" / "sample_leads.json"
SAMPLE_PERMITS = ROOT / "data" / "sample_permits.json"
SAMPLE_EVENTS = ROOT / "data" / "sample_events.json"
SAMPLE_CONTENT = ROOT / "data" / "sample_content.json"


def _require_keys() -> None:
    missing = [k for k in ("ANTHROPIC_API_KEY", "TAVILY_API_KEY") if not os.getenv(k)]
    if missing:
        raise HTTPException(503, f"Missing {', '.join(missing)} in .env. Use the sample data meanwhile.")
load_dotenv(ROOT / ".env")

app = FastAPI(title="BlendIQ", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(usage.BudgetExceeded)
def over_budget(request: Request, exc: usage.BudgetExceeded) -> JSONResponse:
    return JSONResponse(status_code=429, content={"detail": str(exc)})


# The owner sees these, so they name no vendor. The log keeps the details.
@app.exception_handler(llm.ClaudeRefused)
def ai_refused(request: Request, exc: llm.ClaudeRefused) -> JSONResponse:
    return JSONResponse(status_code=502, content={"detail": "The AI service declined this request. Try different wording."})


@app.exception_handler(llm.BadAnswer)
def ai_unreadable(request: Request, exc: llm.BadAnswer) -> JSONResponse:
    return JSONResponse(status_code=502, content={"detail": "The AI answer could not be read. Try again in a moment."})


@app.get("/health")
def health() -> dict:
    return {
        "ok": True,
        "anthropic_key": bool(os.getenv("ANTHROPIC_API_KEY")),
        "tavily_key": bool(os.getenv("TAVILY_API_KEY")),
    }


@app.get("/api/logo")
def logo(website: str) -> dict:
    """The business's own icon URL from its homepage <link> tags, or null."""
    return {"url": site_logo.find_logo(website.strip()[:300])}


@app.get("/api/sample-run", response_model=AnalyzeResponse)
def sample_run() -> AnalyzeResponse:
    return AnalyzeResponse.model_validate(json.loads(SAMPLE_RUN.read_text()))


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze(req: AnalyzeRequest) -> AnalyzeResponse:
    missing = [k for k in ("ANTHROPIC_API_KEY", "TAVILY_API_KEY") if not os.getenv(k)]
    if missing:
        raise HTTPException(503, f"Missing {', '.join(missing)} in .env. Use 'Load saved run' meanwhile.")

    # The owner's site is read while competitors are found; only then are their sites read.
    with ThreadPoolExecutor(max_workers=1) as pool:
        owner = pool.submit(tavily_pipeline.extract_pages, [req.website])
        competitors, c1 = tavily_pipeline.find_competitors(req.business_type, req.neighborhood, req.website, req.place)
        rival_pages, c2a = tavily_pipeline.extract_pages([c.url for c in competitors])
        owner_pages, c2b = owner.result()
    pages = {**rival_pages, **owner_pages}
    status, c2 = tavily_pipeline.read_status(req.website, competitors, pages), c2a and c2b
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


@app.get("/api/sample-leads", response_model=FindCustomersResponse)
def sample_leads() -> FindCustomersResponse:
    return FindCustomersResponse.model_validate(json.loads(SAMPLE_LEADS.read_text()))


@app.post("/api/find-customers", response_model=FindCustomersResponse)
def find_customers(body: FindCustomersRequest) -> FindCustomersResponse:
    _require_keys()
    if not body.competitors and not body.business_name.strip():
        raise HTTPException(422, "No competitors yet. Run the analysis first.")
    return leads.find_customers(body.request, body.competitors, body.business_name[:120])


@app.get("/api/sample-permits", response_model=PermitsResponse)
def sample_permits() -> PermitsResponse:
    return PermitsResponse.model_validate(json.loads(SAMPLE_PERMITS.read_text()))


@app.post("/api/permits", response_model=PermitsResponse)
def find_permits(req: AnalyzeRequest) -> PermitsResponse:
    _require_keys()
    return permits.find_permits(req)


@app.post("/api/permits/ask", response_model=PermitsResponse)
def ask_permits(body: PermitQuestion) -> PermitsResponse:
    """A special request, e.g. sidewalk tables: which permits it needs, from official pages."""
    _require_keys()
    return permits.find_permits(body.request, body.question)


@app.get("/api/sample-events", response_model=EventsResponse)
def sample_events() -> EventsResponse:
    return EventsResponse.model_validate(json.loads(SAMPLE_EVENTS.read_text()))


@app.post("/api/events", response_model=EventsResponse)
def find_events(req: AnalyzeRequest) -> EventsResponse:
    _require_keys()
    return events.find_events(req)


@app.get("/api/sample-content-plan", response_model=ContentPlanResponse)
def sample_content_plan() -> ContentPlanResponse:
    return ContentPlanResponse.model_validate(json.loads(SAMPLE_CONTENT.read_text()))


@app.post("/api/content-plan", response_model=ContentPlanResponse)
def content_plan(body: ContentPlanRequest) -> ContentPlanResponse:
    """Next week's posts, one a day, each built on a sentence from the owner's own site."""
    _require_keys()
    try:
        return content.plan_week(body)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
