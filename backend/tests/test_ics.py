from datetime import date

from icalendar import Calendar

from app.ics import build_ics
from app.schema import EventRow


def test_ics_creates_one_recurring_event_for_multiple_meeting_days():
    calendar_bytes = build_ics(
        [
            EventRow(
                title="CS 101",
                days=["MO", "WE"],
                start_time="09:00",
                end_time="10:15",
            )
        ],
        "America/Los_Angeles",
        date(2026, 1, 12),
        date(2026, 5, 1),
    )

    events = [component for component in Calendar.from_ical(calendar_bytes).walk() if component.name == "VEVENT"]
    assert len(events) == 1
    assert b"BYDAY=MO,WE" in calendar_bytes
