# engram

| Project | Badges |
|:--------|:-------|
| **GitHub Actions** | [![Backend](https://github.com/sherzod-juraev/engram/actions/workflows/backend.yml/badge.svg?branch=main)](https://github.com/sherzod-juraev/engram/actions/workflows/backend.yml) [![Frontend](https://github.com/sherzod-juraev/engram/actions/workflows/frontend.yml/badge.svg?branch=main)](https://github.com/sherzod-juraev/engram/actions/workflows/frontend.yml) |
| **Backend** | [![Python](https://img.shields.io/badge/python-3.13%2B-blue)](https://www.python.org/) [![FastAPI](https://img.shields.io/badge/FastAPI-framework-009688)](https://fastapi.tiangolo.com/) [![uv](https://img.shields.io/badge/uv-package%20manager-blue)](https://docs.astral.sh/uv/) [![Ruff](https://img.shields.io/badge/Ruff-enabled-brightgreen)](https://docs.astral.sh/ruff/) [![mypy: strict](https://img.shields.io/badge/mypy-strict-blue.svg)](https://mypy.readthedocs.io/) [![Interrogate](https://img.shields.io/badge/Interrogate-100%25-brightgreen)](https://interrogate.readthedocs.io/) [![Nox](https://img.shields.io/badge/nox-sessions-blue)](https://nox.thea.codes/) |
| **Frontend** | [![React](https://img.shields.io/badge/React-library-61DAFB)](https://react.dev/) [![TypeScript: strict](https://img.shields.io/badge/TypeScript-strict-3178C6)](https://www.typescriptlang.org/) [![Vite](https://img.shields.io/badge/Vite-build%20tool-646CFF)](https://vite.dev/) [![Bootstrap](https://img.shields.io/badge/Bootstrap-5-7952B3)](https://getbootstrap.com/) [![ESLint](https://img.shields.io/badge/ESLint-enabled-4B32C3)](https://eslint.org/) [![Prettier](https://img.shields.io/badge/Prettier-enabled-brightgreen)](https://prettier.io/) [![Vitest](https://img.shields.io/badge/Vitest-tests-6E9F18)](https://vitest.dev/) |
| **License** | [![License](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE) |

A flashcard web application that schedules reviews with spaced repetition.

> [!NOTE]
> engram is a prototype and a personal learning project. It runs locally and has no public
> deployment.

## Features

- **Study.** Decks and cards with Markdown, a list of the cards that are due, and a review with four grades. Each
  grade schedules the next review with the SM-2 algorithm and is kept in the history of the card. The history page
  also says why the card is due at its date and draws an estimate of how its recall falls.
- **Account.** Registration and login, and one settings page with the names, email, password and
  the appearance that follows the account: theme, accent color and animations.
- **Administration.** A list of accounts with search and sorting, creating and deleting accounts,
  and a command that grants the admin role. An account can be blocked with a reason and unblocked.
  The page shows totals of the server and a chart of the reviews for each day.
- **Operation.** The registration can be closed, requests are logged, and the terms of service and
  the privacy policy are versioned.

The [backend architecture](development/backend/ARCHITECTURE.md) and the
[frontend architecture](development/frontend/ARCHITECTURE.md) describe how it is built.

## Quick start

### With Docker

With [Docker](https://docs.docker.com/get-docker/) alone, run in the root folder:

```bash
docker compose up --build
```

It starts PostgreSQL, applies the migrations and starts the backend and the frontend. Open the
application on `http://localhost:8080`. The API is also on `http://127.0.0.1:8000`, with its
documentation at `/docs`. This setup is for local use and is not a deployment.

### Backend

The backend needs [uv](https://docs.astral.sh/uv/) and a PostgreSQL 16 server
with an empty database. When Python 3.13 or newer is missing, uv installs it.
Copy `config.example.toml` to `config.toml`, write the database and the secret
key in it, and run the commands in the `backend/` folder:

```bash
cd backend
uv sync
uv run alembic upgrade head
uv run fastapi dev
```

The application listens on `http://127.0.0.1:8000`. The health endpoint is
`GET /health`, and the interactive API documentation is at `/docs`. The
[backend setup](development/backend/SETUP.md#configuration) describes every
setting of the file.

To run the quality checks, install [nox](https://nox.thea.codes/) and run it:

```bash
uv sync --group nox
uv run nox
```

### Frontend

The frontend needs [Node.js](https://nodejs.org/) 24.15 or newer. Run the commands in the
`frontend/` folder:

```bash
cd frontend
npm install
npm run dev
```

The development server listens on `http://localhost:5173`. The register and login pages call the
backend at the address in `frontend/.env.development`, so start the backend first and allow this
origin in its `[cors]` table; see the [frontend setup](development/frontend/SETUP.md#backend-connection).
To run the quality checks of the frontend:

```bash
npm run check
```

The [frontend setup](development/frontend/SETUP.md) describes every script.

## Development

| Document | Read it when |
|:---------|:-------------|
| [CONTRIBUTING.md](CONTRIBUTING.md) | making a first change: issues, branches, commits and pull requests |
| [Development guides](development/README.md) | setting up the backend or the frontend, running the checks or writing code |

## License

This project is licensed under the
[GNU Affero General Public License v3.0](LICENSE).
