# Builds the React screens. Only the finished files go into the app's own image, below.
FROM node:22-slim AS web

WORKDIR /src/web

COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY web ./
COPY app/static ../app/static
RUN npm run build


FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app ./app
COPY --from=web /src/app/static/dist ./app/static/dist
COPY integration ./integration

CMD ["python", "-m", "app.main"]
