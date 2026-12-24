# Backend setup

The folders of the backend are described in [the project structure](STRUCTURE.md), and the quality
checks and the dependencies in [checks](CHECKS.md).

## Requirements

- [uv](https://docs.astral.sh/uv/getting-started/installation/).
- Python 3.13 or newer. When it is missing, uv installs it. The file `backend/.python-version`
  names the version that uv uses, which is 3.13. Without it, uv takes the newest Python that it
  finds, so a computer with a newer Python would run the code on a different version than the
  [CI](CHECKS.md#continuous-integration) does. With the file, `uv sync` and `uv run` create the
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
major version as in the [CI](CHECKS.md#continuous-integration), and it is an alternative to installing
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
