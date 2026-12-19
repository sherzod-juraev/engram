# engram

| Project | Badges |
|:--------|:-------|
| **GitHub Actions** | [![Backend](https://github.com/sherzod-juraev/engram/actions/workflows/backend.yml/badge.svg?branch=main)](https://github.com/sherzod-juraev/engram/actions/workflows/backend.yml) |
| **Backend** | [![Python](https://img.shields.io/badge/python-3.13%2B-blue)](https://www.python.org/) [![FastAPI](https://img.shields.io/badge/FastAPI-framework-009688)](https://fastapi.tiangolo.com/) [![uv](https://img.shields.io/badge/uv-package%20manager-blue)](https://docs.astral.sh/uv/) [![Ruff](https://img.shields.io/badge/Ruff-enabled-brightgreen)](https://docs.astral.sh/ruff/) [![mypy: strict](https://img.shields.io/badge/mypy-strict-blue.svg)](https://mypy.readthedocs.io/) [![Interrogate](https://img.shields.io/badge/Interrogate-100%25-brightgreen)](https://interrogate.readthedocs.io/) [![Nox](https://img.shields.io/badge/nox-sessions-blue)](https://nox.thea.codes/) |
| **License** | [![License](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE) |

A flashcard web application that schedules reviews with spaced repetition.

> [!NOTE]
> The project is in its early development stage. The repository contains the
> backend skeleton: a FastAPI application with a health endpoint, the quality
> checks that run on every pull request, and weekly dependency updates by
> Dependabot. The application has no user-facing feature yet.

## Quick start

The backend needs [uv](https://docs.astral.sh/uv/). When Python 3.13 or newer
is missing, uv installs it. Run the commands in the `backend/` folder:

```bash
cd backend
uv sync
uv run fastapi dev
```

The application listens on `http://127.0.0.1:8000`. The health endpoint is
`GET /health`, and the interactive API documentation is at `/docs`.

To run the quality checks, install [nox](https://nox.thea.codes/) and run it:

```bash
uv sync --group nox
uv run nox
```

## Development

| Document | Read it when |
|:---------|:-------------|
| [CONTRIBUTING.md](CONTRIBUTING.md) | making a first change: issues, branches, commits and pull requests |
| [Development guides](development/README.md) | setting up the backend, running the checks or writing code |

## License

This project is licensed under the
[GNU Affero General Public License v3.0](LICENSE).
