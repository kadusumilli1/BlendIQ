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


# ---------- Find Customers: competitor gaps ----------

class FindCustomersRequest(BaseModel):
    request: AnalyzeRequest           # the onboarded business, from the saved run
    competitors: list[Competitor]     # from the saved run, so we don't search again


class GapDraft(BaseModel):  # Claude: one complaint (or praise) quoted from a review page
    competitor: str
    kind: Literal["complaint", "praise"] = "complaint"
    want: str = Field(description="What the customer wanted, in 3-8 plain words")
    quote: str = Field(description="The complaint, copied exactly from the review text")
    review_url: str
    date: str = ""


class GapList(BaseModel):
    gaps: list[GapDraft]


class PitchDraft(BaseModel):  # Claude: how the owner answers one gap
    index: int
    pitch: str
    fact_used: str


class PitchList(BaseModel):
    pitches: list[PitchDraft]


class Gap(GapDraft):
    site: str                         # host of review_url, e.g. tripadvisor.com
    pitch: str = ""
    fact_used: str = ""
    badges: Badges | None = None


class FindCustomersResponse(BaseModel):
    request: AnalyzeRequest
    competitors_checked: int
    pages_read: int
    summary: str                      # e.g. "3 of 5 competitors had readable reviews, 4 gaps verified"
    gaps: list[Gap]
    praise: list[Gap] = []            # what customers love about competitors; shown when gaps are few
    source: Literal["live", "cache", "sample"] = "live"


# ---------- Compliance: permits (backend/permits.py) ----------

class Permit(BaseModel):
    name: str
    issuer: str                       # e.g. "City of Austin Development Services"
    why: str = ""                     # one plain sentence: why this business needs it
    quote: str = ""                   # sentence copied exactly from the source page
    source_url: str                   # must be a page we extracted (drop_unsourced)


class PermitList(BaseModel):  # Claude output
    permits: list[Permit]


class PermitsResponse(BaseModel):
    request: AnalyzeRequest
    permits: list[Permit]
    pages_read: int
    summary: str                      # e.g. "5 permits found on 3 official pages"
    question: str = ""                # the special request this answers; "" for the general list
    source: Literal["live", "cache", "sample"] = "live"


class PermitQuestion(BaseModel):      # POST /api/permits/ask
    request: AnalyzeRequest
    question: str = Field(min_length=3, max_length=200, description="e.g. 'put tables on the sidewalk'")


# ---------- Community Events (backend/events.py) ----------

class CommunityEvent(BaseModel):
    name: str
    date: str = ""                    # as printed on the page; "" if none
    place: str = ""
    why: str = ""                     # why it fits this business
    idea: str = ""                    # one concrete action: sponsor, pop-up, partner...
    quote: str = ""                   # sentence copied exactly from the source page
    source_url: str


class EventList(BaseModel):  # Claude output
    events: list[CommunityEvent]


class EventsResponse(BaseModel):
    request: AnalyzeRequest
    events: list[CommunityEvent]
    pages_read: int
    summary: str
    source: Literal["live", "cache", "sample"] = "live"
