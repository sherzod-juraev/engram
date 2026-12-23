# engram

| Project | Badges |
|:--------|:-------|
| **GitHub Actions** | [![Backend](https://github.com/sherzod-juraev/engram/actions/workflows/backend.yml/badge.svg?branch=main)](https://github.com/sherzod-juraev/engram/actions/workflows/backend.yml) [![Frontend](https://github.com/sherzod-juraev/engram/actions/workflows/frontend.yml/badge.svg?branch=main)](https://github.com/sherzod-juraev/engram/actions/workflows/frontend.yml) |
| **Backend** | [![Python](https://img.shields.io/badge/python-3.13%2B-blue)](https://www.python.org/) [![FastAPI](https://img.shields.io/badge/FastAPI-framework-009688)](https://fastapi.tiangolo.com/) [![uv](https://img.shields.io/badge/uv-package%20manager-blue)](https://docs.astral.sh/uv/) [![Ruff](https://img.shields.io/badge/Ruff-enabled-brightgreen)](https://docs.astral.sh/ruff/) [![mypy: strict](https://img.shields.io/badge/mypy-strict-blue.svg)](https://mypy.readthedocs.io/) [![Interrogate](https://img.shields.io/badge/Interrogate-100%25-brightgreen)](https://interrogate.readthedocs.io/) [![Nox](https://img.shields.io/badge/nox-sessions-blue)](https://nox.thea.codes/) |
| **Frontend** | [![React](https://img.shields.io/badge/React-library-61DAFB)](https://react.dev/) [![TypeScript: strict](https://img.shields.io/badge/TypeScript-strict-3178C6)](https://www.typescriptlang.org/) [![Vite](https://img.shields.io/badge/Vite-build%20tool-646CFF)](https://vite.dev/) [![Bootstrap](https://img.shields.io/badge/Bootstrap-5-7952B3)](https://getbootstrap.com/) [![ESLint](https://img.shields.io/badge/ESLint-enabled-4B32C3)](https://eslint.org/) [![Prettier](https://img.shields.io/badge/Prettier-enabled-brightgreen)](https://prettier.io/) [![Vitest](https://img.shields.io/badge/Vitest-tests-6E9F18)](https://vitest.dev/) |
| **License** | [![License](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE) |

A flashcard web application that schedules reviews with spaced repetition.

> [!NOTE]
> The project is in its early development stage. The repository contains the
> backend: a FastAPI application with registration, login, decks, cards, reviews and
> a health endpoint, a PostgreSQL schema that Alembic manages, and the SM-2
> scheduler, a pure Python package that decides when a card is due again. The
> quality checks run on every pull request, and Dependabot updates the
> dependencies every week. The application has decks and cards, lists the cards
> that are due, and grades a card, which schedules its next review and keeps the
> history of the grades. It counts the cards and the due cards of each deck, can list only the decks with due cards, counts the due cards over all of them, and its long lists come in pages. It serves the terms of service and the privacy policy with their version. It stores the appearance settings of each user. A user can add a name and change the email and the password, and a new password ends the older sessions.
> The repository also contains the start of the frontend: a React and TypeScript
> application with Bootstrap and routing. It has register and login pages that call the backend, where a new user accepts the terms and is logged in at once, and a page for a logged-in user that lists the decks with their number of cards and due cards, in numbered pages, creates a deck, edits it, and deletes it (a delete asks for a confirmation). A deck opens a page with its cards, with both sides of each card, in numbered pages, creates a card, edits it, and deletes it (a delete asks for a confirmation). A review page shows the due cards of a deck one at a time and records a grade for each. A reviews page lists the decks with due cards, and the header shows how many cards are due. On a narrow screen the menu is a panel that slides over the page. The interface has a light and a dark theme that can follow the system, a settings page for the theme, the accent color and the animations, which the account keeps on every device, a profile page for the first and last name, the email and the password, a home page that explains the application, an about page and a footer that say who builds the application and link to its code, pages for the terms of service and the privacy policy, and a notice on every page that the application is a prototype.
> See the [backend architecture](development/backend/ARCHITECTURE.md) and the
> [frontend architecture](development/frontend/ARCHITECTURE.md) for the structures.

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
