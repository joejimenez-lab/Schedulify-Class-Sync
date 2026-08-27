from __future__ import annotations

import io
import os
from datetime import date
from typing import List, Optional, Tuple

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
import pytz

from .schema import EventRow, ExtractResponse, ICSRequest
from .llm_gemini import GeminiExtractionError, GeminiTimeoutError, extract_from_file
from .parser import from_gemini_json
from .ics import build_ics

load_dotenv()  # load .env at startup

app = FastAPI(title="Schedulify Class Sync (Backend)")

SUPPORTED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _resolve_timezone(tz_name: Optional[str]) -> str:
    timezone = tz_name or os.environ.get("DEFAULT_TIMEZONE") or "UTC"
    try:
        pytz.timezone(timezone)
    except pytz.UnknownTimeZoneError as exc:
        raise HTTPException(status_code=400, detail=f"Unknown timezone: {timezone}") from exc
    return timezone


def _apply_global_dates(
    events: List[EventRow],
    start: Optional[date],
    end: Optional[date],
) -> List[EventRow]:
    updated: List[EventRow] = []
    for ev in events:
        updates = {}
        if start and ev.start_date is None:
            updates["start_date"] = start
        if end and ev.end_date is None:
            updates["end_date"] = end
        updated.append(ev if not updates else ev.model_copy(update=updates))
    return updated


def _resolve_date_range(
    events: List[EventRow],
    start: Optional[date],
    end: Optional[date],
) -> Tuple[date, date]:
    event_starts = [ev.start_date for ev in events if ev.start_date]
    event_ends = [ev.end_date for ev in events if ev.end_date]

    resolved_start = start or (min(event_starts) if event_starts else None)
    resolved_end = end or (max(event_ends) if event_ends else None)

    if resolved_start is None or resolved_end is None:
        raise HTTPException(
            status_code=400,
            detail="Provide start_date and end_date (either globally or per event).",
        )
    if resolved_start > resolved_end:
        raise HTTPException(
            status_code=400,
            detail="start_date must be before end_date.",
        )
    return resolved_start, resolved_end


def _stream_ics(data: bytes, filename: str = "schedule.ics") -> StreamingResponse:
    headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
    return StreamingResponse(io.BytesIO(data), headers=headers, media_type="text/calendar")


def _model_dates(events: List[EventRow], raw: dict) -> Tuple[Optional[date], Optional[date]]:
    starts = [event.start_date for event in events if event.start_date]
    ends = [event.end_date for event in events if event.end_date]
    raw_start = raw.get("term_start_date")
    raw_end = raw.get("term_end_date")
    try:
        inferred_start = date.fromisoformat(raw_start) if raw_start else None
    except ValueError:
        inferred_start = None
    try:
        inferred_end = date.fromisoformat(raw_end) if raw_end else None
    except ValueError:
        inferred_end = None
    return inferred_start or (min(starts) if starts else None), inferred_end or (max(ends) if ends else None)


@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/extract-gemini", response_model=ExtractResponse)
async def extract_gemini(
    file: UploadFile = File(..., description="Screenshot image"),
    start_date: Optional[date] = Form(None),
    end_date: Optional[date] = Form(None),
    timezone: Optional[str] = Form(None),
):
    mime_type = (file.content_type or "").lower()
    if mime_type not in SUPPORTED_MIME_TYPES:
        raise HTTPException(status_code=400, detail="Upload a PNG, JPG, WEBP, or PDF file.")

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Files must be 10 MB or smaller.")
    try:
        raw = await run_in_threadpool(extract_from_file, file_bytes, mime_type)
    except GeminiTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except GeminiExtractionError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    events = from_gemini_json(raw)
    tz = _resolve_timezone(timezone)
    events = _apply_global_dates(events, start_date, end_date)

    inferred_start, inferred_end = _model_dates(events, raw)
    needs_dates = not ((start_date or inferred_start) and (end_date or inferred_end))

    note = None
    if needs_dates:
        note = "Add the term's start and end dates before exporting to calendar."

    return ExtractResponse(
        events=events,
        timezone=tz,
        inferred_start=inferred_start,
        inferred_end=inferred_end,
        needs_dates=needs_dates,
        note=note,
    )

@app.post("/ics")
async def make_ics(payload: ICSRequest):
    events = _apply_global_dates(payload.events, payload.start_date, payload.end_date)
    tz = _resolve_timezone(payload.timezone)
    start, end = _resolve_date_range(events, payload.start_date, payload.end_date)
    try:
        ics_bytes = build_ics(events, tz, start, end)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return _stream_ics(ics_bytes)
