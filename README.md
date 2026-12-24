# Schedulify Class Sync

Upload a class-schedule image or PDF, review Gemini's extracted classes, and download an `.ics` calendar file for Google Calendar, Apple Calendar, or Outlook.

## How it works

1. The browser uploads a PNG, JPG, WEBP, or PDF (up to 10 MB).
2. FastAPI sends the uploaded file to Gemini with instructions to return class meetings as JSON. The default model is `gemini-2.5-flash-lite`.
3. The backend validates class titles, days, times, and any visible term dates.
4. You review and edit the events, set any missing term dates, and download a recurring `.ics` file.

Uploads leave your device during extraction. Use a sample schedule without student IDs or personal details when trying it out. Calendar export is separate: it works locally with reviewed rows, without calling Gemini or connecting to a calendar account.

## Run with Docker

Create `backend/.env` from the example and add your Google AI Studio key:

```bash
cp .env.example backend/.env
```

Then start the app:

```bash
docker compose up --build
```

Open http://localhost:8080. The health endpoint is http://localhost:8080/api/health.

## Local development

Use Python 3.10+ for the API and Node.js 22 for the frontend (the version used in the Dockerfile).

Terminal 1:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -e .
cp ../.env.example .env
uvicorn app.main:app --reload --port 8000
```

Terminal 2:

```bash
cd frontend
cp .env.local.example .env.local
npm ci
npm run dev
```

Open http://localhost:3000. The direct API health check is http://localhost:8000/health.

## Try a calendar export without a Gemini key

With the local API running, paste this into a terminal. It exports one fictional lab meeting every Tuesday and Thursday for the specified date range. No upload or API key is needed for this step.

```bash
curl --fail-with-body http://localhost:8000/ics \
  -H 'Content-Type: application/json' \
  -d '{"timezone":"America/Los_Angeles","start_date":"2026-09-01","end_date":"2026-12-10","events":[{"title":"Design Lab","days":["TU","TH"],"start_time":"09:30","end_time":"10:45"}]}' \
  -o design-lab.ics
```

Open the file in a calendar app to preview the recurring meeting. To run the parser and calendar tests, use `python -m pip install pytest` followed by `python -m pytest` in the backend environment.

## Environment

Backend (`backend/.env`):

```dotenv
GEMINI_API_KEY=your_google_ai_studio_key
GEMINI_MODEL=gemini-2.5-flash-lite
DEFAULT_TIMEZONE=America/Los_Angeles
```

Frontend (`frontend/.env.local`):

```dotenv
NEXT_PUBLIC_API_BASE=http://localhost:8000
```

`GEMINI_MODEL` is optional; `gemini-2.5-flash-lite` is the default for fast schedule extraction.
