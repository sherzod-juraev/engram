# Backend setup

## Project structure

```text
backend/
├── engram/                     # Source code
│   ├── core/                   # Shared infrastructure: configuration, database, authentication
│   │   ├── config.py           # Settings models and the reader of the TOML file
│   │   ├── cors.py             # The CORS middleware: the origins come from the configuration
│   │   ├── database.py         # Engine, session factory and the get_session dependency
│   │   ├── pagination.py       # Page parameters, the Page schema and the numbers of a page
│   │   ├── security.py         # Password hashing and access tokens
│   │   └── startup.py          # check_startup: validates all the settings at start-up
│   ├── features/               # One sub-package for each feature of the application
│   │   ├── admin/              # The admin role; no model and no endpoint
│   │   │   ├── cli.py          # The command that grants and revokes the role
│   │   │   └── service.py      # set_admin
│   │   ├── cards/              # The cards of a deck
│   │   │   ├── models.py       # The model Card
│   │   │   ├── router.py       # POST, GET /decks/{deck_id}/cards, GET /decks/{deck_id}/cards/due and GET, PATCH, DELETE /cards/{card_id}
│   │   │   ├── schemas.py      # CardCreate, CardUpdate and CardRead
│   │   │   └── service.py      # create_card, list_cards, list_due_cards, get_card, get_card_for_update, update_card and delete_card
│   │   ├── decks/              # The decks of a user
│   │   │   ├── models.py       # The model Deck
│   │   │   ├── router.py       # POST /decks, GET /decks and GET, PATCH, DELETE /decks/{deck_id}
│   │   │   ├── schemas.py      # DeckCreate, DeckUpdate and DeckRead
│   │   │   └── service.py      # create_deck, list_decks, get_deck, update_deck and delete_deck
│   │   ├── legal/              # The Terms of Service and the Privacy Policy; it has no model
│   │   │   ├── documents.json  # The text of both documents and their version
│   │   │   ├── router.py       # GET /legal
│   │   │   ├── schemas.py      # LegalRead, LegalDocument and LegalSection
│   │   │   └── service.py      # get_legal_documents and current_version
│   │   ├── reviews/            # The reviews of the cards: the grade of the user and its history
│   │   │   ├── models.py       # The model Review
│   │   │   ├── router.py       # POST /cards/{card_id}/reviews
│   │   │   ├── schemas.py      # ReviewCreate and GradeName
│   │   │   └── service.py      # review_card
│   │   ├── settings/           # The appearance settings of a user
│   │   │   ├── models.py       # The model UserSettings
│   │   │   ├── router.py       # GET, PATCH and DELETE /settings
│   │   │   ├── schemas.py      # SettingsRead and SettingsUpdate
│   │   │   └── service.py      # get_settings, update_settings and reset_settings
│   │   ├── summary/            # The numbers of cards of the decks; read-only, it has no model
│   │   │   ├── router.py       # GET /summary/decks and GET /summary/due
│   │   │   ├── schemas.py      # DeckSummaryRead
│   │   │   └── service.py      # DeckSummary and list_deck_summaries
│   │   ├── users/              # Registration, login and the current user
│   │   │   ├── models.py       # The model User
│   │   │   ├── dependencies.py # get_current_user and get_current_user_id
│   │   │   ├── router.py       # The endpoints of /auth and /users/me
│   │   │   ├── schemas.py      # The request and response bodies
│   │   │   └── service.py      # Create, find and change users
│   │   ├── api.py              # api_router: includes the router of every feature
│   │   └── models.py           # Imports the model module of every feature, for Alembic
│   ├── scheduler/              # The SM-2 scheduler: pure Python, no other dependencies
│   │   ├── __init__.py         # Public names of the package
│   │   ├── models.py           # Grade, CardState and new_card
│   │   └── sm2.py              # schedule: the SM-2 algorithm
│   ├── __init__.py
│   └── main.py                 # The FastAPI application, its lifespan and the health endpoint
├── migrations/                 # Alembic
│   ├── versions/               # The migration files, one for each change of the schema
│   ├── env.py                  # Connects Alembic to the settings and to the models
│   └── script.py.mako          # The template of a new migration file
├── tests/                      # Test suite, mirrors engram/
│   ├── core/                   # Tests of engram/core/
│   ├── features/               # Tests of engram/features/
│   │   ├── admin/              # Tests of the service and the command of the admin role
│   │   ├── cards/              # Tests of the model, the service and the endpoints of cards
│   │   ├── decks/              # Tests of the model, the service and the endpoints of decks
│   │   ├── legal/              # Tests of the documents and the endpoint
│   │   ├── reviews/            # Tests of the model, the schema, the service, the endpoint and the lock of reviews
│   │   ├── settings/           # Tests of the model, the service and the endpoints of settings
│   │   ├── summary/            # Tests of the service and the endpoint of the summaries
│   │   ├── users/              # Tests of the model, the service and the endpoints of users
│   │   ├── conftest.py         # Fixtures: a session, a client and two users (alice and bob)
│   │   ├── test_aggregators.py # Every feature is registered in the two collecting modules
│   │   └── test_dependencies.py # The features import each other only in the allowed direction
│   ├── scheduler/              # Tests of engram/scheduler/
│   ├── conftest.py             # Shared fixtures: a clean configuration cache
│   ├── helpers.py              # Builds configuration files and unique emails for the tests
│   ├── test_health.py          # Tests of the health endpoint of engram/main.py
│   └── test_lifespan.py        # Tests of the lifespan of engram/main.py
├── .gitignore                  # Git ignore rules of the backend
├── .dockerignore               # Files that stay out of the image
├── alembic.ini                 # Logging settings of Alembic; it holds no database URL
├── config.example.toml         # Template of the configuration file
├── Dockerfile                  # The image of the backend
├── docker/                     # Files of the containers
│   └── initdb/                 # Init scripts of the database; one creates engram_test
│   └── entrypoint.py           # Writes the configuration of a container and starts its command
├── noxfile.py                  # Nox sessions
├── pyproject.toml              # Project metadata, dependency groups and the settings of the tools
└── uv.lock                     # Locked versions of all dependencies (generated by uv)
```

## Requirements

- [uv](https://docs.astral.sh/uv/getting-started/installation/).
- Python 3.13 or newer. When it is missing, uv installs it. The file `backend/.python-version`
  names the version that uv uses, which is 3.13. Without it, uv takes the newest Python that it
  finds, so a computer with a newer Python would run the code on a different version than the
  [CI](#continuous-integration) does. With the file, `uv sync` and `uv run` create the
  environment with 3.13 and replace an environment that was created with another version.
- [PostgreSQL](https://www.postgresql.org/download/) 16 or newer, with an empty database for the
  application. Either install it, or start it with [Docker](https://docs.docker.com/get-docker/)
  as described in [Local database with Docker](#local-database-with-docker). The `tests` and
  `migrations` nox sessions connect to it, so a `config.toml` that describes it must exist. The
  tests of the features need the tables, so the migrations must be applied to this database first.

> [!NOTE]
> The version 3.13 is written in five places: `requires-python`, the Ruff setting
> `target-version` and the mypy setting `python_version` in `pyproject.toml`, `python-version` in
> the workflow `backend.yml`, and `.python-version`. Change them together.

## Configuration

The application reads its settings from a TOML file. Every table of the file has one model in
[`engram/core/config.py`](../../backend/engram/core/config.py), and the models check the file.

```bash
cp config.example.toml config.toml    # in the backend/ folder; then edit config.toml
```

| Table | Key | Type | Meaning |
|:------|:----|:-----|:--------|
| `[database]` | `host` | text | Host name or address of the PostgreSQL server |
| | `port` | integer | Port of the server, 5432 by default in PostgreSQL |
| | `name` | text | Name of the database |
| | `user` | text | Name of the database user |
| | `password` | text | Password of the database user |
| `[auth]` | `secret_key` | text | Key that signs the access tokens; at least 32 characters |
| | `algorithm` | text | Signing algorithm of the tokens; only `HS256` is allowed |
| | `access_token_expire_minutes` | integer | Minutes that an access token stays valid; greater than zero |
| | `registration_open` | boolean | Whether a visitor may create an account; required |
| `[cors]` | `allowed_origins` | list of text | Origins of the browser pages that may call the API, for example `["http://localhost:5173"]`; an empty list allows none |

- The path of the file comes from the environment variable `ENGRAM_CONFIG`. Without it, the file
  `backend/config.toml` is read.
- The file is checked when the application starts: the lifespan calls `check_startup()`, which
  loads every table. A missing file, a missing table, a missing key, an unknown key or an invalid
  value stops the application with a message that names the problem. A wrong value is never
  printed, so a secret cannot leak into the message.
- Every table is required, including `[cors]`, so a deployment that forgot it stops at start-up
  and not in silence. An origin has the form `http://host` or `https://host` with an optional
  port, in lowercase, with no path and no trailing slash, because that is the form that a browser
  sends in its `Origin` header. The wildcard `*` is refused. An empty list is valid and means
  that no other origin may call the API, which is right when the frontend and the API share one
  origin. During local work with the frontend of Vite, the list is `["http://localhost:5173"]`.
  A deployment lists the origin of its own frontend.
- Create the secret key with
  `python -c "import secrets; print(secrets.token_urlsafe(48))"`. The value in
  `config.example.toml` is too short on purpose, so the application does not start until it is
  replaced.
- The application does not connect to the database at start-up. The first connection opens when
  the first query runs.
- For local work, any database user who may create tables is enough. A deployment should use a
  user that has rights on the engram database only.

> [!WARNING]
> `config.toml` holds the password of the database and the secret key, so git ignores it. Git
> ignores every file `backend/config*.toml` except `config.example.toml`, so a copy such as
> `config.test.toml` is ignored too. Never commit these files. Only `config.example.toml`, with
> fake values, belongs in the repository.

## The backend with Docker

The same `compose.yaml` can run the whole application. Run in the root folder:

```bash
docker compose up --build
```

Four services start in this order. `db` is the database. `migrate` applies the migrations and
stops. `backend` serves the API on `http://127.0.0.1:8000`. `frontend` serves the
[application](../frontend/SETUP.md#run-with-docker) on `http://localhost:8080`. To start the
backend without the frontend, run `docker compose up --build backend`. Use `--build` after a change of the
code, because the image holds a copy of it. Stop a local `fastapi dev` first, because both use
the port 8000.

The image holds no configuration. [`docker/entrypoint.py`](../../backend/docker/entrypoint.py)
writes one when a container starts, with a random secret key, so no key is stored in the
repository. A new container has a new key, so users log in again. The password of the database in
`compose.yaml` is for this local server only. This setup is not a deployment.

The registration is open. To close it, set the variable when the containers start, for example in
PowerShell: `$env:ENGRAM_REGISTRATION_OPEN="false"; docker compose up -d`. The value is `true` or
`false`.

## Local database with Docker

The file [`compose.yaml`](../../compose.yaml) in the root folder starts a PostgreSQL 16 server in a
container. It is the same
major version as in the [CI](#continuous-integration), and it is an alternative to installing
PostgreSQL. It needs [Docker](https://docs.docker.com/get-docker/) with the Compose plugin. Run the
commands in the root folder or in `backend/`:

```bash
docker compose up -d db # starts the server in the background; the first start downloads the image
docker compose ps       # the status becomes "healthy" after a few seconds
```

| Command | Effect |
|:--------|:-------|
| `docker compose stop` | Stops the container; the data stays |
| `docker compose down` | Removes the container; the data stays in the volume `engram-db`, so the next `up -d` finds it |
| `docker compose down -v` | Removes the container and the volume, so every database is empty again |

The server has two databases. The database `engram` is for development, and the database
`engram_test` is for the tests, so a test can never touch the rows that were written by hand. The
script in `backend/docker/initdb/` creates the second one. Init scripts run only when the server starts
with an empty volume, so a changed script takes effect only after `docker compose down -v`. After
that command, apply the migrations again, because the databases are empty.

The `[database]` table of `config.toml` for the development database is:

```toml
[database]
host = "127.0.0.1"
port = 5433
name = "engram"
user = "engram"
password = "engram-dev"
```

To run the tests against the test database, copy `config.toml` to `config.test.toml`, change only
`name` to `"engram_test"`, and select the file with `ENGRAM_CONFIG`:

```bash
ENGRAM_CONFIG=config.test.toml uv run nox -s migrations tests    # bash
```

```powershell
$env:ENGRAM_CONFIG = "config.test.toml"                          # PowerShell
uv run nox -s migrations tests
Remove-Item Env:ENGRAM_CONFIG                                    # use config.toml again
```

- The port is 5433 and not 5432, so a PostgreSQL that is installed on the computer keeps its
  port. The container publishes the port on `127.0.0.1` only, so no other computer can connect.
- Write `127.0.0.1` and not `localhost` as the host. On Windows, `localhost` can resolve to the
  IPv6 address `::1` first, where nothing listens, so every new connection waits before it falls
  back to IPv4. The test suite opens many connections: it took 110 seconds with `localhost` and 7
  seconds with `127.0.0.1` for one test folder.
- The password `engram-dev` is a development value for a server that only this computer can reach,
  like the temporary password of the CI. Never use it for a deployment.

## Running the application

Create the database and the user in PostgreSQL (or start the
[database with Docker](#local-database-with-docker)), write them in `config.toml`, and run the
commands in the `backend/` folder:

```bash
uv sync
uv run alembic upgrade head    # creates the tables; run it again after each new migration
uv run fastapi dev
```

`uv sync` installs the runtime dependencies and the default group `dev`. The application listens
on `http://127.0.0.1:8000`. The health endpoint is `GET /health`, and the interactive API
documentation is at `/docs`. The application to start is set in `[tool.fastapi]` of
`pyproject.toml`.

To try the users feature in the interactive documentation, open `/docs`, send
`POST /auth/register` with an email, a password and the `version` of `GET /legal` as `terms_version`, press **Authorize**, enter the email and the
password, and send `GET /users/me`. The same token works for the endpoints of `/decks` and `/cards`. This writes
a real row into the database of `config.toml`, because only the tests roll their changes back.

## Database migrations

[Alembic](https://alembic.sqlalchemy.org/) applies the changes of the database schema. A migration
is a Python file in `migrations/versions/`. Its function `upgrade` makes a change, and its function
`downgrade` undoes it. The database remembers the last applied migration in the table
`alembic_version`. Run the commands in the `backend/` folder. The database must exist, and
`config.toml` must point to it.

| Command | What it does |
|:--------|:-------------|
| `uv run alembic current` | Shows the migration that the database is at |
| `uv run alembic heads` | Shows the newest migration in the files |
| `uv run alembic history` | Lists all the migrations in order |
| `uv run alembic revision --autogenerate -m "create decks table"` | Writes a new migration by comparing the models with the database |
| `uv run alembic upgrade head` | Applies all the migrations that the database has not seen |
| `uv run alembic downgrade -1` | Undoes the last applied migration |

The word `head` is the newest migration of the chain, as `HEAD` is the newest commit of a branch.

### Changing the schema

1. Add or change a model, which is a subclass of `Base`.
2. For a new feature, import its model module in `engram/features/models.py` as
   `<feature>_models`. The file `migrations/env.py` does not change.
3. Run `uv run alembic revision --autogenerate -m "<verb> <object>"`, for example
   `-m "create decks table"`. The file appears in `migrations/versions/`, and its name starts with
   the date. The [conventions](CONVENTIONS.md#migrations) describe the message.
4. Read the file and correct it. Autogenerate writes a draft, not a final answer. Explain the
   change in the docstring of the file.
5. Run `uv run alembic upgrade head`. Then run `downgrade -1` and `upgrade head` once more, to
   check that both directions work.
6. Commit the model and the migration in the same pull request.

> [!WARNING]
> Autogenerate cannot tell a rename from a drop followed by an add, so a renamed column would lose
> its data. It also proposes to drop the table of a model that `features/models.py` does not
> import. Check
> every `drop_` call before the commit, and write a rename by hand.

Migration files are source code. They are committed, because every database, from a laptop to
production, must receive the same changes in the same order, and a file cannot be generated again
with the same result. The settings of Alembic are in `[tool.alembic]` of `pyproject.toml`. The file
`alembic.ini` holds only the logging, and it must never hold a database URL. A new migration file is
formatted by Ruff automatically. The rules for writing migrations are in the
[conventions](CONVENTIONS.md#database).

## Admin account

An account gets the admin role only from the server. Register the account first. While the
registration is closed, create it with the command instead, which asks for the password. Then grant
the role. Both commands run in `backend/`:

```bash
uv run python -m engram.features.admin.cli create you@example.com
uv run python -m engram.features.admin.cli grant you@example.com
```

`revoke` in place of `grant` removes the role. With Docker Compose, run it in the running
container, from the root of the repository:

```bash
docker compose exec backend python -m engram.features.admin.cli create you@example.com
docker compose exec backend python -m engram.features.admin.cli grant you@example.com
```

## Tool settings

The settings of all the tools are in `pyproject.toml`, one table for each tool. Every setting has a
comment that explains it.

| Tool | Table | Run by |
|:-----|:------|:-------|
| Ruff | `[tool.ruff]` and its sub-tables | `lint` |
| mypy | `[tool.mypy]` | `types` |
| interrogate | `[tool.interrogate]` | `docstrings` |
| pytest | `[tool.pytest]` | `tests` |
| FastAPI | `[tool.fastapi]` | `fastapi dev` and `fastapi run` |
| Alembic | `[tool.alembic]`, and `alembic.ini` for the logging | the `alembic` commands |

> [!WARNING]
> Do not create `ruff.toml`, `mypy.ini` or `pytest.toml`. A separate file takes precedence over
> `pyproject.toml`, so the settings in `pyproject.toml` would be ignored without any message.

## Dependency groups

The runtime dependencies are in `[project]`:

| Package | Used for |
|:--------|:---------|
| `fastapi[standard]` | The web framework, the server (uvicorn), Pydantic and the test client |
| `sqlalchemy[asyncio]` | The ORM and the asynchronous engine; the extra adds greenlet |
| `asyncpg` | The asynchronous PostgreSQL driver |
| `alembic` | The database migrations, applied on every deployment with `alembic upgrade head` |
| `argon2-cffi` | The Argon2id hashing of passwords |
| `pyjwt` | The creation and the check of the JSON Web Tokens |

The tools for development are in dependency groups, and each nox session installs only the groups
that it needs.

| Group | Packages | Used by |
|:------|:---------|:--------|
| `dev-test` | pytest, pytest-sugar | `tests`, `types` |
| `dev-lint` | ruff | `lint` |
| `dev-types` | mypy | `types` |
| `dev-docstring` | interrogate | `docstrings` |
| `dev` | all the `dev-*` groups | installed by `uv sync` by default |
| `nox` | nox | `uv sync --group nox` |

## Changing dependencies

> [!WARNING]
> `uv.lock` is generated by uv and is committed. Never edit it by hand.

Add or remove a dependency with uv, so that `pyproject.toml` and `uv.lock` change together:

```bash
uv add --group dev-test pytest-xdist       # add to a group
uv remove --group dev-test pytest-xdist    # remove from a group
uv lock                                    # refresh the lock after editing pyproject.toml
uv lock --check                            # fail if uv.lock is out of date, change nothing
uv lock --upgrade                          # move every package to the newest allowed version
```

- The nox sessions install with `--locked`, so a session fails when `uv.lock` does not match
  `pyproject.toml`. Commit both files together.
- After `uv lock --upgrade`, run `uv run nox`: a newer ruff or mypy can report new problems.
  Commit the refreshed lock on its own.

## Nox sessions

[Nox](https://nox.thea.codes/) runs the quality checks. It creates a separate virtual environment
for each session with uv, installs the dependency groups that the session needs from `uv.lock`,
and runs the commands.

| Session | What it runs |
|:--------|:-------------|
| `lint` | `ruff check` and `ruff format --check` on `engram`, `tests`, `migrations` and `noxfile.py` |
| `types` | `mypy` in strict mode on `engram` and on `tests` |
| `docstrings` | `interrogate` on `engram`; the docstring coverage must be 100% |
| `tests` | `pytest`; many tests use the database of `config.toml`, so the migrations must be applied first |
| `migrations` | `alembic upgrade head` on the database of `config.toml`; not run by default |

`nox` without arguments runs the first four sessions. The `migrations` session changes a database,
so it runs only when it is named, for example `uv run nox -s migrations tests`. The tests of the
features roll back what they write, but they need the tables, so run `migrations` after a new
migration and before `tests`.

A session stops at its first failing command, so fix it and run the session again.

```bash
uv sync --group nox             # install nox once
uv run nox -l                   # list all sessions
uv run nox                      # run all sessions
uv run nox -s lint              # run one session
uv run nox -s tests -- -k health  # arguments after -- are passed to pytest
```

> [!NOTE]
> On Windows, uv can print a warning about a registry entry and a warning about hardlinks. Both
> are harmless. Setting `UV_LINK_MODE=copy` removes the second one.

## Continuous integration

The workflow [`backend.yml`](../../.github/workflows/backend.yml) runs on every pull request to
`main` and on every push to `main`. It has two jobs, which run the nox sessions on Python 3.13:

| Job | Sessions |
|:----|:---------|
| Lint, types, docstrings | `lint`, `types`, `docstrings` |
| Tests | `migrations`, `tests` |

The `Tests` job starts a PostgreSQL 16 service container with a health check, writes a test
`config.toml` for it, with an empty list of CORS origins, and selects the file with
`ENGRAM_CONFIG`. The password in that file belongs
to the temporary database of the job and is not a secret. The job applies the migrations to the
empty database first, so every migration is tested, and then runs the tests.

A newer run on the same branch cancels an older run that is still going.

[Dependabot](../../.github/dependabot.yml) opens one pull request a week for the GitHub Actions and
one for the Python packages. The Python update changes only `uv.lock`. The titles are
`ci: bump ...` and `build(backend): bump ...`.
