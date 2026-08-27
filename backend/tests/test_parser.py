from app.parser import from_gemini_json, normalize_days
from app.schema import INDEX_TO_DAY_CODE


def _codes(days: list[int]) -> list[str]:
    return [INDEX_TO_DAY_CODE[day] for day in days]


def test_split_day_names_do_not_add_sunday():
    assert _codes(normalize_days(["Tue/Thu"])) == ["TU", "TH"]
    assert _codes(normalize_days(["Tuesday Thursday"])) == ["TU", "TH"]
    assert _codes(normalize_days(["TR"])) == ["TU", "TH"]


def test_parser_preserves_dates_and_rejects_incomplete_events():
    events = from_gemini_json(
        {
            "events": [
                {
                    "title": "CS 101",
                    "days": "Tue/Thu",
                    "start_time": "9:30 AM",
                    "end_time": "10:45 AM",
                    "start_date": "2026-01-12",
                    "end_date": "2026-05-01",
                },
                {
                    "title": "Unreadable row",
                    "days": "MO",
                    "start_time": None,
                    "end_time": None,
                },
            ]
        }
    )

    assert len(events) == 1
    assert events[0].days == ["TU", "TH"]
    assert events[0].start_time == "09:30"
    assert events[0].end_time == "10:45"
    assert str(events[0].start_date) == "2026-01-12"
    assert str(events[0].end_date) == "2026-05-01"
