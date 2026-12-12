"""Shared request/response schemas. Owned by Person 4; change only with team agreement.

The API response shape here must match data/sample_run.json and frontend/src/types.ts.
"""
from typing import Literal

from pydantic import BaseModel, Field


# ---------- Request ----------

class VoiceProfile(BaseModel):
    tone_words: list[str] = Field(default_factory=list, description="Exactly 3 tone words")
    sample: str = Field("", description="One short sample the owner wrote")
    never_say: list[str] = Field(default_factory=list)
    must_mention: list[str] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    website: str
    business_type: str
    neighborhood: str
    city: str = "Austin"
    voice: VoiceProfile = Field(default_factory=VoiceProfile)


# ---------- Claude outputs (what each prompt must return) ----------

class Competitor(BaseModel):
    name: str
    url: str


class CompetitorList(BaseModel):  # Step 1
    competitors: list[Competitor]


class CompetitorMatch(BaseModel):
    competitor: str
    line: str
    url: str


class SharedLine(BaseModel):
    owner_line: str
    matches: list[CompetitorMatch]


class SharedList(BaseModel):  # Step 3
    shared: list[SharedLine]


class RewriteDraft(BaseModel):
    before: str
    after: str
    fact_used: str
    source_url: str


class RewriteList(BaseModel):  # Step 4
    rewrites: list[RewriteDraft]


# ---------- API response ----------

class ReadStatus(BaseModel):
    owner_read: bool
    competitors_total: int
    competitors_read: int
    thin_or_skipped: int
    summary: str  # e.g. "4 of 5 competitors read, 1 thin or skipped"


class Badges(BaseModel):
    no_never_say: bool
    uses_must_mention: bool


class Rewrite(RewriteDraft):
    badges: Badges


class AnalyzeResponse(BaseModel):
    request: AnalyzeRequest
    competitors: list[Competitor]
    read_status: ReadStatus
    owner_sentence_count: int
    score: int = Field(ge=0, le=100, description="% of owner sentences with >=1 verified match")
    shared: list[SharedLine]
    rewrites: list[Rewrite]
    source: Literal["live", "cache", "sample"] = "live"
