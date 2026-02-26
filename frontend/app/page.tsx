"use client";

import React, { useEffect, useMemo, useState } from "react";

// If NEXT_PUBLIC_API_BASE is set (e.g., http://127.0.0.1:8001 for local dev),
// we will call that directly (no /api prefix).
// If it's empty (production on Fly), we will call same-origin with a /api prefix.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";

const api = (path: string) => {
  // if API_BASE exists -> use it directly (local two-terminal dev)
  // else -> same-origin with /api prefix (Fly single URL)
  return API_BASE ? `${API_BASE}${path}` : `/api${path}`;
};

const HERO_TYPING_PHRASES = [
  "Upload your schedule screenshot",
  "Let AI extract your class blocks",
  "Export a clean calendar in seconds",
];

const COMMON_TIMEZONES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
  "UTC",
];

type IconName =
  | "upload"
  | "spark"
  | "calendar"
  | "file"
  | "clock"
  | "check"
  | "alert"
  | "plus"
  | "trash"
  | "external"
  | "info";

const Icon = ({ name, className = "" }: { name: IconName; className?: string }) => {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  if (name === "upload") {
    return (
      <svg {...common}>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <path d="M7 10l5-5 5 5" />
        <path d="M12 5v12" />
      </svg>
    );
  }
  if (name === "spark") {
    return (
      <svg {...common}>
        <path d="M12 3l1.4 3.6L17 8l-3.6 1.4L12 13l-1.4-3.6L7 8l3.6-1.4L12 3z" />
        <path d="M5 14l.8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8L5 14z" />
        <path d="M19 13l.8 2.2L22 16l-2.2.8L19 19l-.8-2.2L16 16l2.2-.8L19 13z" />
      </svg>
    );
  }
  if (name === "calendar") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 11h18" />
      </svg>
    );
  }
  if (name === "file") {
    return (
      <svg {...common}>
        <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
        <path d="M14 2v5h5" />
      </svg>
    );
  }
  if (name === "clock") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }
  if (name === "check") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12l2.5 2.5L16 9" />
      </svg>
    );
  }
  if (name === "alert") {
    return (
      <svg {...common}>
        <path d="M10.3 3.9L1.8 18.3a1.4 1.4 0 0 0 1.2 2h18a1.4 1.4 0 0 0 1.2-2L13.7 3.9a1.4 1.4 0 0 0-2.4 0z" />
        <path d="M12 9v4M12 17h.01" />
      </svg>
    );
  }
  if (name === "plus") {
    return (
      <svg {...common}>
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  }
  if (name === "trash") {
    return (
      <svg {...common}>
        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
      </svg>
    );
  }
  if (name === "external") {
    return (
      <svg {...common}>
        <path d="M14 4h6v6" />
        <path d="M10 14L20 4" />
        <path d="M20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8h.01M11 12h1v4h1" />
    </svg>
  );
};


const DAY_TOKEN_MAP: Record<string, string> = {
  m: "MO",
  mon: "MO",
  monday: "MO",
  t: "TU",
  tu: "TU",
  tue: "TU",
  tues: "TU",
  tuesday: "TU",
  w: "WE",
  wed: "WE",
  wednesday: "WE",
  th: "TH",
  thu: "TH",
  thur: "TH",
  thurs: "TH",
  thursday: "TH",
  f: "FR",
  fri: "FR",
  friday: "FR",
  sa: "SA",
  sat: "SA",
  saturday: "SA",
  su: "SU",
  sun: "SU",
  sunday: "SU",
};

interface EventDraft {
  title: string;
  days: string[];
  start_time: string;
  end_time: string;
  location?: string | null;
  instructor?: string | null;
  notes?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  termLabel?: string | null;
}

interface ExtractResponse {
  events: EventDraft[];
  timezone: string;
  inferred_start?: string | null;
  inferred_end?: string | null;
  needs_dates?: boolean;
  note?: string | null;
}

const toEventDraft = (rows: EventDraft[] = []): EventDraft[] =>
  rows.map((row) => ({
    ...row,
    days: Array.isArray(row.days) ? row.days : [],
    location: row.location ?? "",
    instructor: row.instructor ?? "",
    notes: row.notes ?? "",
    start_date: row.start_date ?? "",
    end_date: row.end_date ?? "",
  }));

const normalizeDaysInput = (value: string): string[] => {
  const tokens = value.split(/[^A-Za-z]+/).filter(Boolean);
  const normalized: string[] = [];
  tokens.forEach((token) => {
    const key = token.trim().toLowerCase();
    if (!key) return;
    const mapped = DAY_TOKEN_MAP[key] || key.slice(0, 2).toUpperCase();
    if (!normalized.includes(mapped)) {
      normalized.push(mapped);
    }
  });
  return normalized;
};

const makeDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

const DAY_INDEX: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

const pad2 = (n: number) => String(n).padStart(2, "0");

const normalizeDay = (day: string): string | null => {
  const key = day.trim().toUpperCase().slice(0, 2);
  return DAY_INDEX[key as keyof typeof DAY_INDEX] !== undefined ? key : null;
};

const parseTime = (value?: string | null): { hour: number; minute: number } | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{1,2})(?::?(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2] || "0", 10);
  const ampm = match[3]?.toUpperCase();
  if (ampm === "PM" && hour !== 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
};

const firstOccurrenceDate = (startDate: string, days: string[]): string | null => {
  if (!startDate || !days?.length) return null;
  const base = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(base.getTime())) return null;
  const dayIndexes = days
    .map(normalizeDay)
    .filter((d): d is keyof typeof DAY_INDEX => Boolean(d));
  if (!dayIndexes.length) return null;
  const baseDow = base.getDay();
  let best: Date | undefined;
  dayIndexes.forEach((d) => {
    const targetDow = DAY_INDEX[d];
    const diff = (targetDow - baseDow + 7) % 7;
    const candidate = new Date(base);
    candidate.setDate(base.getDate() + diff);
    if (!best || candidate < best) {
      best = candidate;
    }
  });
  if (!best) return null;
  const yyyy = best.getFullYear();
  const mm = pad2(best.getMonth() + 1);
  const dd = pad2(best.getDate());
  return `${yyyy}-${mm}-${dd}`;
};

const toGCalStamp = (datePart: string, time: { hour: number; minute: number }) => {
  const [y, m, d] = datePart.split("-").map((n) => parseInt(n, 10));
  if (!y || !m || !d) return null;
  return `${y}${pad2(m)}${pad2(d)}T${pad2(time.hour)}${pad2(time.minute)}00`;
};

const buildGoogleCalendarUrl = (
  evt: EventDraft,
  timezone: string,
  globalStartDate: string,
  globalEndDate: string
): string | null => {
  const baseStart = evt.start_date?.trim() || globalStartDate.trim();
  if (!baseStart) return null;

  const startDate = firstOccurrenceDate(baseStart, evt.days || []);
  if (!startDate) return null;

  const startTime = parseTime(evt.start_time);
  const endTime = parseTime(evt.end_time);
  if (!startTime || !endTime) return null;

  const startStamp = toGCalStamp(startDate, startTime);
  const endStamp = toGCalStamp(startDate, endTime);
  if (!startStamp || !endStamp) return null;

  const title = evt.title?.trim() || "Class meeting";
  const detailsParts: string[] = [];
  if (evt.notes?.trim()) detailsParts.push(evt.notes.trim());
  if (evt.instructor?.trim()) detailsParts.push(`Instructor: ${evt.instructor.trim()}`);
  if (evt.days?.length) detailsParts.push(`Meets: ${evt.days.join(", ")}`);
  const details = detailsParts.join("\n") || "Added from Schedulify Class Sync";
  const location = evt.location?.trim() || "";
  const tz = (timezone || "UTC").trim() || "UTC";
  const recurrenceDays: string[] = [];
  (evt.days || []).forEach((day) => {
    const normalized = normalizeDay(day);
    if (normalized && !recurrenceDays.includes(normalized)) {
      recurrenceDays.push(normalized);
    }
  });

  let recurParam = "";
  if (recurrenceDays.length) {
    const rruleParts = ["FREQ=WEEKLY", `BYDAY=${recurrenceDays.join(",")}`];
    const untilRaw = evt.end_date?.trim() || globalEndDate.trim();
    if (untilRaw) {
      const sanitized = untilRaw.replace(/[^0-9]/g, "");
      if (/^\d{8}$/.test(sanitized)) {
        rruleParts.push(`UNTIL=${sanitized}`);
      }
    }
    recurParam = `&recur=${encodeURIComponent(`RRULE:${rruleParts.join(";")}`)}`;
  }

  return (
    "https://calendar.google.com/calendar/render?action=TEMPLATE" +
    `&text=${encodeURIComponent(title)}` +
    `&details=${encodeURIComponent(details)}` +
    `&location=${encodeURIComponent(location)}` +
    `&dates=${startStamp}/${endStamp}` +
    `&ctz=${encodeURIComponent(tz)}`
    + recurParam
  );
};

export default function HomePage() {
  const [file, setFile] = useState<File | null>(null);
  const [events, setEvents] = useState<EventDraft[]>([]);
  const [timezone, setTimezone] = useState("UTC");
  const [detectedTimezone, setDetectedTimezone] = useState("UTC");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [includeHint, setIncludeHint] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [needsDates, setNeedsDates] = useState(false);
  const [inferredRange, setInferredRange] = useState<{ start?: string | null; end?: string | null }>(
    {}
  );
  const [typedLine, setTypedLine] = useState("");
  const [typingPhraseIndex, setTypingPhraseIndex] = useState(0);
  const [typingDeleting, setTypingDeleting] = useState(false);

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      setDetectedTimezone(tz);
      setTimezone((prev) => (prev === "UTC" ? tz : prev));
    } catch (err) {
      setDetectedTimezone("UTC");
    }
  }, []);

  useEffect(() => {
    const currentPhrase = HERO_TYPING_PHRASES[typingPhraseIndex];

    if (!typingDeleting && typedLine === currentPhrase) {
      const pauseTimer = window.setTimeout(() => setTypingDeleting(true), 1100);
      return () => window.clearTimeout(pauseTimer);
    }

    if (typingDeleting && typedLine === "") {
      const nextTimer = window.setTimeout(() => {
        setTypingDeleting(false);
        setTypingPhraseIndex((prev) => (prev + 1) % HERO_TYPING_PHRASES.length);
      }, 250);
      return () => window.clearTimeout(nextTimer);
    }

    const tickTimer = window.setTimeout(() => {
      setTypedLine((prev) =>
        typingDeleting
          ? currentPhrase.slice(0, Math.max(0, prev.length - 1))
          : currentPhrase.slice(0, prev.length + 1)
      );
    }, typingDeleting ? 35 : 70);

    return () => window.clearTimeout(tickTimer);
  }, [typedLine, typingDeleting, typingPhraseIndex]);

  const timezoneOptions = useMemo(() => {
    const candidates = [...COMMON_TIMEZONES, detectedTimezone];
    return Array.from(new Set(candidates)).sort((a, b) => {
      const detected = detectedTimezone || "UTC";
      if (a === detected) return -1;
      if (b === detected) return 1;
      return a.localeCompare(b);
    });
  }, [detectedTimezone]);

  const hasEvents = events.length > 0;
  const canDownload = hasEvents && Boolean(startDate.trim() && endDate.trim()) && !busy;
  const startMissing = needsDates && !startDate.trim();
  const endMissing = needsDates && !endDate.trim();

  const onFileChange = (f: File | null) => {
    setFile(f);
    setEvents([]);
    setStatus(null);
    setError(null);
    setNote(null);
    setNeedsDates(false);
    setInferredRange({});
  };

  const updateEvent = (index: number, patch: Partial<EventDraft>) => {
    setEvents((prev) =>
      prev.map((evt, idx) => (idx === index ? { ...evt, ...patch } : evt))
    );
  };

  const removeEvent = (index: number) => {
    setEvents((prev) => prev.filter((_, idx) => idx !== index));
  };

  const addEmptyEvent = () => {
    setEvents((prev) => [
      ...prev,
      {
        title: "New Class",
        days: ["MO"],
        start_time: "09:00",
        end_time: "10:00",
        location: "",
        instructor: "",
        notes: "",
      },
    ]);
  };

  const handleExtract = async () => {
    if (!file) {
      setError("Choose a screenshot or PDF first.");
      return;
    }
    setBusy(true);
    setError(null);
    setStatus("Contacting AI model…");
    try {
      const makeExtractFormData = () => {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("timezone", timezone);
        if (startDate.trim()) {
          fd.append("start_date", startDate.trim());
        }
        if (endDate.trim()) {
          fd.append("end_date", endDate.trim());
        }
        fd.append("include_heuristic_hint", String(includeHint));
        return fd;
      };

      const endpoints = ["/extract-ai", "/extract-gemini"];
      let response: Response | null = null;
      let lastErrorText = "";

      for (const endpoint of endpoints) {
        const attempt = await fetch(api(endpoint), {
          method: "POST",
          body: makeExtractFormData(),
        });
        if (attempt.ok) {
          response = attempt;
          break;
        }
        lastErrorText = await attempt.text();
        if (attempt.status !== 404) {
          throw new Error(lastErrorText || `Extraction failed (${attempt.status}).`);
        }
      }

      if (!response) {
        throw new Error(lastErrorText || "Extraction endpoint not found on backend.");
      }

      const data: ExtractResponse = await response.json();
      setEvents(toEventDraft(data.events || []));
      setNote(data.note ?? null);
      setNeedsDates(Boolean(data.needs_dates));
      setInferredRange({ start: data.inferred_start, end: data.inferred_end });
      if (!startDate.trim() && data.inferred_start) {
        setStartDate(data.inferred_start);
      }
      if (!endDate.trim() && data.inferred_end) {
        setEndDate(data.inferred_end);
      }
      if (data.timezone) {
        setTimezone(data.timezone);
      }
      setStatus(`Found ${data.events?.length || 0} classes.`);
    } catch (err: any) {
      setError(err?.message || "Extraction error");
      setStatus(null);
    } finally {
      setBusy(false);
    }
  };

  const preparedEvents = useMemo(
    () =>
      events.map((evt) => ({
        ...evt,
        days: evt.days.filter(Boolean),
        location: evt.location?.trim() || undefined,
        instructor: evt.instructor?.trim() || undefined,
        notes: evt.notes?.trim() || undefined,
        start_date: evt.start_date?.trim() || undefined,
        end_date: evt.end_date?.trim() || undefined,
      })),
    [events]
  );

  const handleDownload = async () => {
    if (!canDownload) return;
    setBusy(true);
    setError(null);
    setStatus("Building calendar…");
    try {
      const payload = {
        timezone,
        start_date: startDate.trim(),
        end_date: endDate.trim(),
        events: preparedEvents,
      };
      const response = await fetch(api("/ics"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Calendar build failed (${response.status}).`);
      }
      const blob = await response.blob();
      makeDownload(blob, "schedule.ics");
      setStatus("Downloaded schedule.ics");
    } catch (err: any) {
      setError(err?.message || "Unable to build calendar");
      setStatus(null);
    } finally {
      setBusy(false);
    }
  };

  const inferredText = useMemo(() => {
    if (!inferredRange.start && !inferredRange.end) {
      return "";
    }
    if (inferredRange.start && inferredRange.end) {
      return `AI spotted ${inferredRange.start} → ${inferredRange.end}`;
    }
    if (inferredRange.start) {
      return `AI spotted a start date: ${inferredRange.start}`;
    }
    return `AI spotted an end date: ${inferredRange.end}`;
  }, [inferredRange]);

  const progressSteps = [
    { label: "Upload", done: Boolean(file) },
    { label: "Extract", done: hasEvents },
    { label: "Export", done: canDownload },
  ];

  const dateRangeLabel =
    startDate.trim() && endDate.trim()
      ? `${startDate.trim()} -> ${endDate.trim()}`
      : "Pick term dates";

  return (
    <div className="page-container">
      <header className="hero">
        <div>
          <p className="eyebrow">Schedulify Class Sync</p>
          <h1>Turn any schedule screenshot into a polished calendar.</h1>
          <p className="lead">
            Upload a PNG/JPG/PDF, we AI-extract it, you fine-tune any rows,
            then download a clean .ics for Apple, Google, or Outlook.
          </p>
          <div className="typing-banner" aria-live="polite">
            <Icon name="spark" className="typing-icon" />
            <span className="typing-text">{typedLine || "\u00A0"}</span>
            <span className="typing-caret" aria-hidden="true">|</span>
          </div>
          <div className="progress-rail" aria-label="Progress">
            {progressSteps.map((step) => (
              <div key={step.label} className={`progress-chip ${step.done ? "done" : ""}`}>
                <Icon name={step.done ? "check" : "info"} />
                {step.label}
              </div>
            ))}
          </div>
        </div>
      </header>

      {needsDates && (
        <div className="callout warning emphasis">
          AI didn’t capture the overall term dates. Enter the start and end of the term below so we can build the calendar.
        </div>
      )}

      <section className="summary-strip" aria-label="Current setup">
        <div className="summary-item">
          <span>Classes</span>
          <strong>{events.length}</strong>
        </div>
        <div className="summary-item">
          <span>Timezone</span>
          <strong>{timezone}</strong>
        </div>
        <div className="summary-item">
          <span>Date range</span>
          <strong>{dateRangeLabel}</strong>
        </div>
      </section>

      <section className="grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="title-with-icon"><Icon name="upload" /> 1. Upload your schedule</h2>
              <p>Supports screenshots, photos, and portal exports (PDF).</p>
            </div>
            {file && <span className="pill">{file.name}</span>}
          </div>
          <div className="dropzone">
            <input
              id="file"
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => onFileChange(e.target.files?.[0] || null)}
            />
            <label htmlFor="file" className="dropzone-label">
              {file ? "Choose a different file" : "Click to choose or drop a file"}
            </label>
            <p className="dropzone-hint">PNG, JPG, HEIC, or PDF · up to 10 MB</p>
          </div>
          <div className="actions">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={includeHint}
                onChange={(e) => setIncludeHint(e.target.checked)}
              />
              Send an OCR text hint to the AI model (helps with blurry images)
            </label>
            <button className="btn btn-primary" onClick={handleExtract} disabled={!file || busy}>
              <span className="btn-content">
                <Icon name="spark" />
                {busy ? "Working..." : "Extract schedule"}
              </span>
            </button>
          </div>
          <ul className="mini-tips">
            <li><Icon name="file" /> Use the clearest screenshot you have.</li>
            <li><Icon name="clock" /> Include full day/time columns if possible.</li>
          </ul>
          {status && <p className="status status-banner"><Icon name="check" /> {status}</p>}
          {error && <p className="error status-banner error-banner"><Icon name="alert" /> {error}</p>}
        </div>

        <aside className="card">
          <h2 className="title-with-icon"><Icon name="calendar" /> 2. Term + timezone</h2>
          <p className="helper">
            Your calendar needs the actual term dates. Use the inferred range if
            it looks right, or enter the start/end you prefer.
          </p>
          <label className="field">
            <span>Timezone</span>
            <select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                  {tz === detectedTimezone ? " (Detected)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className={`field ${startMissing ? "field-missing" : ""}`}>
            <span>Start date</span>
            <input
              type="date"
              value={startDate.trim()}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label className={`field ${endMissing ? "field-missing" : ""}`}>
            <span>End date</span>
            <input
              type="date"
              value={endDate.trim()}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
          {inferredText && <div className="callout"><Icon name="info" /> {inferredText}</div>}
          {needsDates && (
            <div className="callout warning">
              <Icon name="alert" /> Add both a start and end date before downloading the .ics file.
            </div>
          )}
          {note && <div className="callout neutral"><Icon name="info" /> {note}</div>}
        </aside>
      </section>

      {hasEvents && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="title-with-icon"><Icon name="check" /> 3. Review & tweak classes</h2>
              <p>Edit any field (title, days, time, location, notes).</p>
            </div>
            <button className="btn btn-ghost" onClick={addEmptyEvent}>
              <span className="btn-content"><Icon name="plus" /> Add class</span>
            </button>
          </div>
          <div className="event-list">
            {events.map((evt, index) => {
              const gcalUrl = buildGoogleCalendarUrl(evt, timezone, startDate, endDate);
              return (
                <div key={`evt-${index}`} className="event-row">
                  <div className="event-row__header">
                    <strong>Class {index + 1}</strong>
                    <div className="event-row__actions">
                      {gcalUrl && (
                        <a className="link" href={gcalUrl} target="_blank" rel="noopener noreferrer">
                          <Icon name="external" /> Add to Google Calendar
                        </a>
                      )}
                      <button className="link link-danger" onClick={() => removeEvent(index)}>
                        <Icon name="trash" /> Remove
                      </button>
                    </div>
                  </div>
                  <div className="event-grid">
                    <label className="field">
                      <span>Title</span>
                      <input
                        value={evt.title}
                        onChange={(e) => updateEvent(index, { title: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>Days (MO,TU,WE…)</span>
                      <input
                        value={evt.days.join(", ")}
                        onChange={(e) => updateEvent(index, { days: normalizeDaysInput(e.target.value) })}
                        placeholder="MO,WE or Mon/Wed"
                      />
                    </label>
                    <label className="field">
                      <span>Start time</span>
                      <input
                        value={evt.start_time}
                        onChange={(e) => updateEvent(index, { start_time: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>End time</span>
                      <input
                        value={evt.end_time}
                        onChange={(e) => updateEvent(index, { end_time: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>Location</span>
                      <input
                        value={evt.location || ""}
                        onChange={(e) => updateEvent(index, { location: e.target.value })}
                        placeholder="Room / Zoom"
                      />
                    </label>
                    <label className="field">
                      <span>Instructor</span>
                      <input
                        value={evt.instructor || ""}
                        onChange={(e) => updateEvent(index, { instructor: e.target.value })}
                      />
                    </label>
                    <label className="field field-full">
                      <span>Notes</span>
                      <textarea
                        value={evt.notes || ""}
                        rows={2}
                        onChange={(e) => updateEvent(index, { notes: e.target.value })}
                        placeholder="Section, lab, reminders"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!hasEvents && (
        <section className="card empty-state-card">
          <h2 className="title-with-icon"><Icon name="spark" /> Ready when you are</h2>
          <p className="helper">
            Upload a screenshot and click <strong>Extract schedule</strong>. Your classes will show up here for quick edits.
          </p>
        </section>
      )}

      <section className="card footer-card">
        <div>
          <h2 className="title-with-icon"><Icon name="calendar" /> 4. Download & import</h2>
          <p>
            When everything looks good, download a single .ics file and import it
            into Apple Calendar, Google Calendar, or Outlook.
          </p>
        </div>
        <div className="footer-actions">
          <button className="btn btn-secondary" onClick={handleDownload} disabled={!canDownload}>
            <span className="btn-content">
              <Icon name="file" />
              {busy ? "Preparing..." : "Download calendar file (.ics)"}
            </span>
          </button>
          {!hasEvents && <p className="helper">Run extraction first to enable download.</p>}
        </div>
      </section>
    </div>
  );
}
