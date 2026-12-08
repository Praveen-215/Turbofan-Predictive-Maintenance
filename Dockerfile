# TURBOGUARD AI — FastAPI + TensorFlow Backend Container (Google Cloud Run)
FROM --platform=linux/amd64 python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TF_CPP_MIN_LOG_LEVEL=2 \
    PORT=8080

# Install system runtime libraries required by TensorFlow and scientific Python wheels
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first for better Docker layer caching
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

# Copy backend source, required ML artifacts, and FD001 runtime dataset files
# preserving project-root-relative layout (/app as BASE_DIR in config.py)
COPY backend /app/backend
COPY models /app/models
COPY data/raw/CMaps/test_FD001.txt /app/data/raw/CMaps/test_FD001.txt
COPY data/raw/CMaps/RUL_FD001.txt /app/data/raw/CMaps/RUL_FD001.txt

EXPOSE 8080

CMD ["sh", "-c", "exec uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
