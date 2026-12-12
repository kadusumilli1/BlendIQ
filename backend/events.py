"""Community Events: nearby events a local business could join, sponsor or partner with.

Claude finds and writes. Code decides: an event survives only if its quote is in a page
Tavily returned and its source_url is that page.
"""
from backend.models import AnalyzeRequest, EventsResponse


def find_events(req: AnalyzeRequest) -> EventsResponse:
    """TODO: Tavily search for events near req.neighborhood/req.city -> extract -> ask_json(EventList) -> verify."""
    raise NotImplementedError("Community Events search is being built")
