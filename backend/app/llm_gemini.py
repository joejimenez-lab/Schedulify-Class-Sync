from __future__ import annotations

import json
import logging
import os
from datetime import date
from typing import Any

from dotenv import find_dotenv, load_dotenv
from google import genai
from google.genai import types

DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite"
REQUEST_TIMEOUT_MS = 35_000
logger = logging.getLogger(__name__)

PROMPT = """
Extract a university class schedule from the attached file.

Return only valid JSON in exactly this shape:
{
  "events": [
    {
      "title": "Course title or code",
      "days": ["MO", "WE"],
      "start_time": "13:00",
      "end_time": "14:30",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "location": "Room/building or null",
      "instructor": "Name or null",
      "notes": "Section or notes or null",
      "termLabel": "Term label or null"
    }
  ],
  "term_start_date": "YYYY-MM-DD or null",
  "term_end_date": "YYYY-MM-DD or null"
}

Rules:
- Use only MO, TU, WE, TH, FR, SA, SU in days.
- Use 24-hour HH:MM times.
- Create a separate event for each lecture, lab, or discussion with a distinct meeting time.
- Copy dates only when visible in the schedule. Do not infer or invent any field.
- Omit an event if its title, day, start time, or end time cannot be read confidently.
""".strip()


class GeminiTimeoutError(RuntimeError):
    pass


class GeminiExtractionError(RuntimeError):
    pass


def _client() -> genai.Client:
    env_path = find_dotenv(usecwd=True) or os.path.join(os.path.dirname(__file__), "..", ".env")
    if os.path.exists(env_path):
        load_dotenv(env_path)
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not api_key:
        raise GeminiExtractionError("Gemini API key is not configured.")
    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS),
    )


def _model_name() -> str:
    return os.getenv("GEMINI_MODEL") or DEFAULT_GEMINI_MODEL


def _as_optional_date(value: Any) -> str | None:
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        return date.fromisoformat(value.strip()).isoformat()
    except ValueError:
        return None


def _parse_response(text: str) -> dict[str, Any]:
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        raise GeminiExtractionError("Gemini returned invalid JSON. Please try a clearer file.") from exc
    if isinstance(data, list):
        data = {"events": data}
    if not isinstance(data, dict) or not isinstance(data.get("events"), list):
        raise GeminiExtractionError("Gemini returned an invalid schedule format. Please try again.")
    data["term_start_date"] = _as_optional_date(data.get("term_start_date"))
    data["term_end_date"] = _as_optional_date(data.get("term_end_date"))
    return data


def extract_from_file(file_bytes: bytes, mime_type: str) -> dict[str, Any]:
    client = _client()
    try:
        response = client.models.generate_content(
            model=_model_name(),
            contents=[
                PROMPT,
                types.Part.from_bytes(data=file_bytes, mime_type=mime_type),
            ],
            config=types.GenerateContentConfig(
                temperature=0,
                response_mime_type="application/json",
            ),
        )
        text = (getattr(response, "text", "") or "").strip()
    except GeminiExtractionError:
        raise
    except Exception as exc:
        logger.exception("Gemini extraction failed")
        message = str(exc).lower()
        if "timeout" in message or "timed out" in message:
            raise GeminiTimeoutError(
                "Gemini took too long to process this file. Try a smaller or clearer upload."
            ) from exc
        raise GeminiExtractionError("Gemini could not process this file. Please try again.") from exc
    finally:
        client.close()

    if not text:
        raise GeminiExtractionError("Gemini returned no schedule data. Please try a clearer file.")
    return _parse_response(text)
