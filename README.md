# Schedulify Class Sync

Upload a class-schedule image or PDF, review Gemini's extracted classes, and download an `.ics` calendar file for Google Calendar, Apple Calendar, or Outlook.

## How it works

1. The browser uploads a PNG, JPG, WEBP, or PDF (up to 10 MB).
2. The FastAPI backend sends that file directly to Gemini 2.5 Flash with a strict JSON schema.
3. The backend validates class titles, days, times, and any visible term dates.
4. You review and edit the events, set any missing term dates, and download a recurring `.ics` file.

Gemini does visual schedule extraction directly; this project does not run a separate OCR or Ollama service.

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

Open http://localhost:3000.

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
