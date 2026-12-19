# Architecture

This document describes the structure of what is built now. It does not describe plans. A pull
request that changes the structure also changes this document.

## Repository layout

```text
engram/
├── .github/
│   ├── ISSUE_TEMPLATE/         # Issue forms: bug, feature and task
│   ├── workflows/              # CI: backend.yml runs the nox sessions
│   ├── dependabot.yml          # Weekly dependency updates
│   └── pull_request_template.md
├── backend/                    # The FastAPI application and the scheduler
├── development/                # Guides for the maintainers
├── CONTRIBUTING.md             # Entry point for contributors
├── LICENSE                     # GNU Affero General Public License v3.0
└── README.md                   # Project overview
```

The file layout of `backend/` is in the [backend setup](backend/SETUP.md#project-structure).

## Backend

The backend has four parts: three inside the Python package `engram`, and the Alembic folder
`migrations/` next to it.

| Part | Module | Responsibility |
|:-----|:-------|:---------------|
| Application | `engram/main.py` | Creates the FastAPI application, runs its lifespan and serves `GET /health`, which returns `{"status": "ok"}` |
| Core | `engram/core/` | Shared infrastructure: the configuration, the database connection and the building blocks of authentication |
| Scheduler | `engram/scheduler/` | Decides when a card is due again |
| Migrations | `migrations/` | Alembic: applies the changes of the database schema, one file for each change |

The application takes its name, version and description from `pyproject.toml`, so the API and the
project metadata cannot disagree.

> [!NOTE]
> The scheduler is not connected to the application yet: no route calls it.

### Organization by feature

The backend is organized by feature, not by layer. The scheduler is independent of everything
else. It is the core of the project, so it is kept as a pure Python package that can be
understood, tested and replaced without the web framework or the database. The package `core`
holds only what every feature needs.

The imports follow four rules, and the arrows of the diagram show the allowed direction:

- `main` imports `core` to start the application.
- A feature imports `core` when it needs the settings or a database session.
- `core` imports no feature, and the scheduler imports neither `core` nor a feature.
- `migrations/env.py` imports `core` and the models of every feature.

```mermaid
flowchart LR
    main["main.py"] --> core["core"]
    feature["a feature"] --> core
    main -. "later" .-> feature
    migrations["migrations/env.py"] --> core
    migrations -. "later" .-> feature
    scheduler["scheduler"]
```

> [!NOTE]
> No feature exists yet, so no test enforces the rules about features. The scheduler rule is
> already enforced, because the scheduler may import only the standard library.

## Core

### Configuration

[`core/config.py`](../backend/engram/core/config.py) reads a TOML file. Each table has one frozen
Pydantic model: `DatabaseSettings` for the table `[database]` and `AuthSettings` for the table
`[auth]`. The password and the secret key are `SecretStr`, so their `repr` shows only asterisks.
The secret key must have at least 32 characters, and the algorithm can only be `HS256`, so a
mistake in the file cannot turn on a weak signature.

`get_database_settings()` and `get_auth_settings()` read the file on their first call, validate
the table and cache the result, so every later call gets the same object. The models forbid unknown
keys, and they report a wrong value without printing it. The file path comes from `ENGRAM_CONFIG`
or, by default, from `backend/config.toml`. The setup steps are in the
[backend setup](backend/SETUP.md#configuration).

### Database

[`core/database.py`](../backend/engram/core/database.py) defines the class `Base` and three
functions. It keeps no global state except `Base.metadata`, the registry of the tables of all
the models.

`Base` is the parent class of every model. Its `metadata` has a naming convention, so every
primary key, foreign key, unique constraint, check and index gets a predictable name, for
example `pk_users` and `fk_decks_owner_id_users`. The names of tables and columns are not
generated. The [conventions](backend/CONVENTIONS.md#database) describe how they are written.

| Function | Result |
|:---------|:-------|
| `create_engine(settings)` | An asynchronous SQLAlchemy engine for PostgreSQL with the `asyncpg` driver |
| `create_sessionmaker(engine)` | The factory of sessions, with `expire_on_commit` off |
| `get_session(request)` | A FastAPI dependency that gives one session to a request and closes it afterwards |

The URL of the engine is built from its parts, so a special character in the password is escaped.
`get_session` never commits: the code that changes data calls `await session.commit()` itself.

### Security

[`core/security.py`](../backend/engram/core/security.py) holds the building blocks of
authentication. It knows no database and no user model.

| Function | Result |
|:---------|:-------|
| `hash_password(password)` | An Argon2id hash, computed in a thread pool |
| `verify_password(password, password_hash)` | `True` or `False`, computed in a thread pool |
| `create_access_token(user_id, settings)` | A signed JWT with the claims `sub`, `iat` and `exp` |
| `decode_access_token(token, settings)` | The user id, or `InvalidAccessTokenError` |

Hashing is slow and uses much memory on purpose, because that makes guessing passwords expensive.
In the event loop it would block every other request, so both functions run it in a thread pool.
`decode_access_token` accepts only the algorithm of the settings and never the one that the header
of the token names, and it requires the claims `exp` and `sub`. Every kind of invalid token raises
the same exception.

[`core/dependencies.py`](../backend/engram/core/dependencies.py) defines `get_current_user_id`. It
reads the bearer token of the request and returns the user id, or answers 401 with the header
`WWW-Authenticate: Bearer`. The id comes from the token alone, without a query to the database.
So a feature needs only the id, for example as the owner of a deck, and `core` needs no `User`
model. The consequence is that a token stays valid until it expires, even if its user was deleted
meanwhile.

### Start-up check

[`core/startup.py`](../backend/engram/core/startup.py) defines `check_startup()`, which calls every
settings function. A mistake in the configuration file then stops the application at start-up, not
at the first use of a setting. A new settings function must be added to it, and a test fails if one
is missing. The check does not connect to the database or to any other service.

### Lifespan

The lifespan in `main.py` first calls `check_startup()`. Then it creates the engine and the
session factory and keeps them in `app.state`. `get_session` reads the factory from there. When the
application stops, the lifespan disposes the engine and so closes its connections.

```mermaid
sequenceDiagram
    participant App as FastAPI application
    participant Life as lifespan
    participant Core as core
    participant Route as a route
    App->>Life: start
    Life->>Core: check_startup()
    Core-->>Life: every table of the file is valid
    Life->>Core: get_database_settings()
    Core-->>Life: database settings
    Life->>Core: create_engine and create_sessionmaker
    Life->>App: app.state.engine and app.state.sessionmaker
    Route->>Core: Depends(get_session)
    Core-->>Route: a new AsyncSession
    App->>Life: stop
    Life->>Core: engine.dispose()
```

The engine is stored in the application, not in a module, so each test can start its own
application with its own engine, and an engine never outlives its event loop.

## Migrations

[Alembic](https://alembic.sqlalchemy.org/) records every change of the database schema as a
migration file in `migrations/versions/`. A file has its own identifier, the identifier of the
migration before it, and two functions: `upgrade` and `downgrade`. The files form a chain, and the
table `alembic_version` in the database holds the identifier of the last applied migration. The
files are committed, so every database receives the same changes in the same order.

The settings of Alembic are in `[tool.alembic]` of `pyproject.toml`. The file `alembic.ini` holds
only the logging, and no database URL. `migrations/env.py` reuses `core`: it builds the engine from
`get_database_settings()`, so the connection settings are written in `config.toml` only.

```mermaid
flowchart TD
    cmd["alembic upgrade head"] --> env["migrations/env.py"]
    env --> settings["get_database_settings()"]
    settings --> engine["create_engine(settings)"]
    engine --> connect["open a connection"]
    connect --> apply["apply the new files<br/>of versions/ in chain order"]
    apply --> dispose["engine.dispose()"]
```

`env.py` sets `target_metadata` to `Base.metadata`. This is what `alembic revision --autogenerate`
compares with the database to write a migration. The offline mode (`--sql`) is not supported. The
commands and the steps of a schema change are in the
[backend setup](backend/SETUP.md#database-migrations).

> [!NOTE]
> No model and no migration exist yet. The first migration comes with the first model.

## Scheduler

The scheduler answers one question: given the state of a card and the answer of the user, when is
the card due again? It implements the SM-2 algorithm. The public names of the package
`engram.scheduler` are `Grade`, `CardState`, `new_card` and `schedule`.

### Types

`Grade` is the answer of the user. Its value is the SM-2 quality `q`, so a formula can use a grade
directly.

| Grade | `q` | Meaning |
|:------|:---:|:--------|
| `AGAIN` | 1 | The user did not remember the card |
| `HARD` | 3 | The user remembered it with serious difficulty |
| `GOOD` | 4 | The user remembered it after a short hesitation |
| `EASY` | 5 | The user remembered it without effort |

`CardState` is the state of one card. It is a frozen dataclass, so it cannot change after it is
created.

| Field | Meaning |
|:------|:--------|
| `ease_factor` | How easy the card is. A larger value makes the intervals grow faster |
| `interval_days` | The number of whole days between the last review and the due date |
| `repetitions` | The number of successful reviews in a row |
| `due` | The moment when the card must be reviewed; always timezone-aware |

`new_card(now)` creates the state of a card that was never reviewed: the ease factor 2.5, no
repetitions, an interval of zero days, and `due` equal to `now`.

### The `schedule` function

`schedule(state, grade, now)` returns the new `CardState` after a review.

```mermaid
flowchart TD
    start["schedule(state, grade, now)"] --> again{"grade is AGAIN?"}
    again -- yes --> lapse["repetitions = 0<br/>interval = 1 day<br/>ease factor unchanged"]
    again -- no --> ease["update the ease factor<br/>never below 1.3"]
    ease --> reps["repetitions + 1"]
    reps --> which{"repetitions"}
    which -- "1" --> first["interval = 1 day"]
    which -- "2" --> second["interval = 6 days"]
    which -- "3 or more" --> grow["interval = previous interval<br/>x ease factor, halves round up"]
    lapse --> due["due = now + interval"]
    first --> due
    second --> due
    grow --> due
    due --> result["return a new CardState"]
```

The ease factor changes by `0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)`:

| Grade | Change of the ease factor |
|:------|:-------------------------:|
| `EASY` | +0.10 |
| `GOOD` | 0 |
| `HARD` | -0.14 |

The new ease factor is rounded to 2 decimals and is never below 1.3. The interval uses the ease
factor after the update, so a grade acts at once. A new card answered with `GOOD`, `GOOD` and
`EASY` gets these results:

| Answer | Ease factor | Repetitions | Interval |
|:-------|:-----------:|:-----------:|:---------|
| `GOOD` | 2.5 | 1 | 1 day |
| `GOOD` | 2.5 | 2 | 6 days |
| `EASY` | 2.6 | 3 | 16 days (6 x 2.6 = 15.6) |

### Properties

- **Pure.** The function does not read the clock, the database or the network. The caller passes
  `now`, so equal arguments give equal results.
- **Immutable.** The function never changes the state it receives. It returns a new one.
- **Timezone-aware.** A naive `datetime` is rejected with a `ValueError` when the state is created.
- **Independent.** The package imports only the standard library.

## How the checks protect the structure

The [CI](backend/SETUP.md#continuous-integration) runs these checks on every pull request.

| Property | Where it is checked |
|:---------|:--------------------|
| The scheduler imports only the standard library | `tests/scheduler/test_isolation.py` |
| A state is immutable and its `due` is timezone-aware | `tests/scheduler/test_models.py` |
| The SM-2 results are correct | `tests/scheduler/test_sm2.py`, with results calculated by hand |
| The configuration is validated and its secrets stay hidden | `tests/core/test_config.py` |
| The secret key is long enough and only one algorithm is allowed | `tests/core/test_config.py` |
| Passwords are hashed and verified in a thread pool | `tests/core/test_security.py` |
| A token is accepted only with the right signature, algorithm, expiry and claims | `tests/core/test_security.py` |
| A request without a valid token gets 401 | `tests/core/test_dependencies.py` |
| The start-up stops on an invalid file, and every settings function is checked | `tests/core/test_startup.py`, `tests/test_lifespan.py` |
| The engine and the sessions are built correctly | `tests/core/test_database.py` |
| The engine and a session connect to a real PostgreSQL server | `tests/core/test_database_connection.py`, with a service container in the CI |
| Every migration applies to an empty database | `migrations` session in the `Tests` job of the CI |
| The lifespan keeps the engine in the state, disposes it, and refuses an invalid file | `tests/test_lifespan.py` |
| The naming convention of `Base` gives the expected names | `tests/core/test_database.py` |
| The migration files are linted and formatted | `lint` session: Ruff on `migrations/` |
| All the code is typed | `types` session: mypy in strict mode |
| Every object has a docstring | `docstrings` session: interrogate at 100% |
