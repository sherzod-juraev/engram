# The image of the backend. It is built in two stages, so uv and its cache stay out of the image
# that runs. The same image runs the application and the migrations.

FROM ghcr.io/astral-sh/uv:python3.13-trixie-slim AS builder
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
WORKDIR /app
# The dependencies are installed before the code is copied, so a change of the code does not install
# them again.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project

FROM python:3.13-slim-trixie
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 ENGRAM_CONFIG=/tmp/config.toml
WORKDIR /app
COPY --from=builder /app/.venv /app/.venv
# `pyproject.toml` is read at run time: it holds the name and the version of the application.
COPY pyproject.toml alembic.ini ./
COPY docker/entrypoint.py docker/
COPY migrations migrations
COPY engram engram

# The application does not run as root.
RUN useradd --system --no-create-home engram
USER engram

EXPOSE 8000
ENTRYPOINT ["python", "docker/entrypoint.py"]
CMD ["fastapi", "run", "--host", "0.0.0.0", "--port", "8000"]
