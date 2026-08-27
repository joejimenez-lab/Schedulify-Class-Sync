FROM node:22-bookworm-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    NODE_ENV=production \
    PORT=8080

WORKDIR /app

# Install Python + Node + Nginx + Supervisor
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip python3-venv nginx supervisor build-essential \
    && rm -rf /var/lib/apt/lists/*

# Create isolated Python environment to avoid PEP 668 issues
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# ---------- Backend ----------
COPY backend/ /app/backend/
WORKDIR /app/backend
RUN pip install --upgrade pip && pip install .

# ---------- Frontend ----------
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --include=dev --fetch-retries=5 --fetch-retry-mintimeout=2000 --fetch-retry-maxtimeout=120000
COPY frontend/ ./

# Allow Next.js build to pick up NEXT_PUBLIC_API_BASE (empty in production for same-origin)
ARG NEXT_PUBLIC_API_BASE
ENV NEXT_PUBLIC_API_BASE=${NEXT_PUBLIC_API_BASE}

RUN npm run build

# ---------- Combine ----------
WORKDIR /app
COPY nginx.conf /etc/nginx/nginx.conf
COPY supervisord.conf /etc/supervisor/conf.d/supervisord.conf

EXPOSE 8080

CMD ["/usr/bin/supervisord", "-n"]
