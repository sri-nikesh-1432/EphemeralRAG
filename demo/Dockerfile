FROM python:3.12-slim

WORKDIR /app

COPY pyproject.toml README.md LICENSE ./
COPY src/ ./src/
COPY demo/ ./demo/

RUN pip install --no-cache-dir -e ".[fastapi]"

EXPOSE 8000

CMD ["sh", "-c", "uvicorn demo.backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
