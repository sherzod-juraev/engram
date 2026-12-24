# Backend architecture

This document describes the structure of the backend as it is built now. It does not describe
plans. A pull request that changes the structure also changes this document. The layout of the
whole repository is in the [development guides](../README.md#repository-layout).

## Backend

The backend has five parts: four inside the Python package `engram`, and the Alembic folder
`migrations/` next to it.

| Part | Module | Responsibility |
|:-----|:-------|:---------------|
| Application | `engram/main.py` | Creates the FastAPI application, adds the CORS and request logging middleware, runs its lifespan and serves `GET /health`, which returns `{"status": "ok"}` |
| Core | `engram/core/` | Shared infrastructure: the configuration, the database connection, the building blocks of authentication, the CORS middleware, the request logging and the pagination of lists |
| Features | `engram/features/` | One sub-package for each feature of the application: its models, schemas, rules and endpoints. The features are `users`, `decks`, `cards`, `reviews`, `summary`, `legal`, `settings` and `admin` |
| Scheduler | `engram/scheduler/` | Decides when a card is due again |
| Migrations | `migrations/` | Alembic: applies the changes of the database schema, one file for each change |

The application takes its name, version and description from `pyproject.toml`, so the API and the
project metadata cannot disagree.

> [!NOTE]
> The feature `cards` calls `new_card` to give a new card its first state. The feature `reviews` calls
> `schedule` when a user grades a card, so the scheduler is connected at both ends.

### Organization by feature

The backend is organized by feature, not by layer. The scheduler is independent of everything
else. It is the core of the project, so it is kept as a pure Python package that can be
understood, tested and replaced without the web framework or the database. The package `core`
holds only what every feature needs.

The imports follow six rules, and the arrows of the diagram show the allowed direction:

- `main` imports `core` to start the application and `features/api.py` to include the endpoints.
- `features/api.py` imports the router of every feature.
- A feature imports `core` when it needs the settings, a database session or a token function.
- A feature imports another feature only when the list `ALLOWED` of `tests/features/test_dependencies.py`
  allows it, and the dependency goes in one direction. Every feature that needs the current user imports `users`.
  Besides that there are six: `cards` to `decks`, `reviews` to `cards`, `summary` to `cards`
  and `decks`, `users` to `legal`, and `admin` to `users`.
  A feature may also import the scheduler.
- `core` imports no feature, and the scheduler imports neither `core` nor a feature.
- `migrations/env.py` imports `core` and `features/models.py`, which imports the model module of
  every feature.

```mermaid
flowchart LR
    main["main.py"] --> core["core"]
    main --> api["features/api.py"]
    api --> feature["a feature"]
    feature --> core
    feature --> scheduler
    cards["cards"] --> decks["decks"]
    reviews["reviews"] --> cards
    summary["summary"] --> cards
    summary --> decks
    users["users"] --> legal["legal"]
    decks --> users
    cards --> users
    reviews --> users
    summary --> users
    settings["settings"] --> users
    admin["admin"] --> users
    migrations["migrations/env.py"] --> core
    migrations --> models["features/models.py"]
    models --> feature
    scheduler["scheduler"]
```

> [!NOTE]
> A test checks that every feature is registered in `features/api.py` and `features/models.py`.
> The scheduler rule is enforced too, because the scheduler may import only the standard library.
> The test `tests/features/test_dependencies.py` enforces the dependencies between the features. No test
> enforces the direction of the other imports.

## Core

### Configuration

[`core/config.py`](../../backend/engram/core/config.py) reads a TOML file. Each table has one frozen
Pydantic model: `DatabaseSettings` for the table `[database]`, `AuthSettings` for the table
`[auth]` and `CorsSettings` for the table `[cors]`. The password and the secret key are `SecretStr`, so their `repr` shows only asterisks.
The secret key must have at least 32 characters, and the algorithm can only be `HS256`, so a
mistake in the file cannot turn on a weak signature. Each origin of `allowed_origins` must have the
form that a browser sends in the `Origin` header: `http` or `https`, a host, an optional port, in
lowercase, with no path and no trailing slash. The wildcard is refused, and an empty list is valid.

`get_database_settings()`, `get_auth_settings()` and `get_cors_settings()` read the file on their first call, validate
the table and cache the result, so every later call gets the same object. The models forbid unknown
keys, and they report a wrong value without printing it. The file path comes from `ENGRAM_CONFIG`
or, by default, from `backend/config.toml`. The setup steps are in the
[backend setup](SETUP.md#configuration).

### Database

[`core/database.py`](../../backend/engram/core/database.py) defines the class `Base` and three
functions. It keeps no global state except `Base.metadata`, the registry of the tables of all
the models.

`Base` is the parent class of every model. Its `metadata` has a naming convention, so every
primary key, foreign key, unique constraint, check and index gets a predictable name, for
example `pk_users` and `fk_decks_owner_id_users`. A unique constraint or an index over several
columns is named after all of them, for example `uq_decks_owner_id_title`. Without that, two
indexes that start with the same column would get the same name. The names of tables and columns
are not generated. The [conventions](CONVENTIONS.md#database) describe how they are written.

| Function | Result |
|:---------|:-------|
| `create_engine(settings)` | An asynchronous SQLAlchemy engine for PostgreSQL with the `asyncpg` driver |
| `create_sessionmaker(engine)` | The factory of sessions, with `expire_on_commit` off |
| `get_session(request)` | A FastAPI dependency that gives one session to a request and closes it afterwards |

The URL of the engine is built from its parts, so a special character in the password is escaped.
`get_session` never commits: the code that changes data calls `await session.commit()` itself.

### Security

[`core/security.py`](../../backend/engram/core/security.py) holds the building blocks of
authentication. It knows no database and no user model. The dependencies that need them are in
the feature [`users`](#users).

| Function | Result |
|:---------|:-------|
| `hash_password(password)` | An Argon2id hash, computed in a thread pool |
| `verify_password(password, password_hash)` | `True` or `False`, computed in a thread pool |
| `create_access_token(user_id, version, settings)` | A signed JWT with the claims `sub`, `ver`, `iat` and `exp` |
| `decode_access_token(token, settings)` | The user id and the version, or `InvalidAccessTokenError` |

Hashing is slow and uses much memory on purpose, because that makes guessing passwords expensive.
In the event loop it would block every other request, so both functions run it in a thread pool.
`decode_access_token` accepts only the algorithm of the settings and never the one that the header
of the token names, and it requires the claims `exp` and `sub`. Every kind of invalid token raises
the same exception.

### CORS

A browser lets a page read the response of another origin only if the response permits it. During
local work the frontend runs on `http://localhost:5173` and the API on another port, so the browser
treats them as two origins. [`core/cors.py`](../../backend/engram/core/cors.py) holds the
middleware that gives the permission.

`ConfiguredOriginsCORSMiddleware` is a subclass of the `CORSMiddleware` of FastAPI. It overrides
one method, `is_allowed_origin`, which answers `True` when the origin is in `allowed_origins` of
the table `[cors]`. The comparison is exact, so another scheme, host or port is another origin.
The settings are read when a request with an `Origin` header arrives, not when the application is
created, so importing `engram.main` does not need the configuration file, and the cache means that
the file is read once. A request without that header, such as one from `curl` or from a test,
never reaches the settings.

| Rule | Value | Why |
|:-----|:------|:----|
| Origins | The list in the configuration | They belong to the environment |
| Methods | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` (`ALLOWED_METHODS`) | The endpoints use these methods |
| Headers | `Authorization`, `Content-Type` (`ALLOWED_HEADERS`) | The bearer token and the JSON bodies |
| Credentials | Not allowed | The API uses a bearer token and no cookie |

The methods and the headers are constants of the module, because they change together with the
endpoints, in one pull request. A test fails when an endpoint uses a method that is not listed.
Before a request with the `Authorization` header or a JSON body, the browser sends a preflight
request. The middleware answers it with 200 for an allowed origin, method and headers, and with
400 otherwise, so the browser does not send the real request.

> [!NOTE]
> The browser enforces CORS, not the server. The middleware does not protect the API from `curl`
> or from another server, and it does not replace the authentication.

### Request logging

[`core/request_logging.py`](../../backend/engram/core/request_logging.py) writes one line to the
standard output for each request:

```text
2026-12-24 13:32:10,120 INFO engram.request 3f9a1c2e GET /decks 200 12.4ms
```

The fields after the logger name are the request id, the method, the path, the status code and the
duration. The id is returned in the `X-Request-ID` header. The server creates it, so a client
cannot put its own text into the log.

The query string, the headers, the body and the address of the client are not logged. An unhandled
error is logged with the request id, its type and the places in the code, and is answered with 500.
Its message is left out, because the message of a database error can contain the values of a query.
`configure_logging` turns off the access log of Uvicorn, which would repeat each line and include
the query string.

### Pagination

A list endpoint does not send a whole list. It sends one page, so a deck with thousands of cards
does not travel in one answer. [`core/pagination.py`](../../backend/engram/core/pagination.py)
holds the three parts that every list endpoint uses, and it imports no feature.

| Part | Job |
|:-----|:----|
| `PageParams` | The page and its size. `limit` is the page size, and `offset` is `(page - 1) * page_size`, the number of rows of the earlier pages |
| `get_page_params` | A dependency that reads `page` and `page_size` from the query string. A page below 1, a size outside 1 to 50, or a word gives 422 |
| `Page[T]` | The answer: the items of the page and the numbers below. `T` is the schema of an item, as in `Page[DeckRead]` |

| Field | Meaning |
|:------|:--------|
| `items` | The items of this page; empty after the last page |
| `total` | The number of all the items of the list, over all the pages |
| `page`, `page_size` | The page and the size that the server used |
| `total_pages` | The number of pages; 0 for an empty list |
| `next_page` | The number of the next page, or `null` on the last page |
| `previous_page` | The number of the previous page, or `null` on the first page |

The decisions behind it:

- **The defaults are page 1 and 20 items, and the largest page has 50.** The text of a card can have
  2000 characters on each side, so the maximum keeps one answer small.
- **The database cuts the page.** The service applies `LIMIT` and `OFFSET`, and `total` comes from a
  separate `count` query with the same filter. A window function in the same query would give no
  total for an empty page. A list therefore needs the same number of queries for a page of one item
  and for a page of fifty.
- **The order is stable.** Every list orders by `created_at` from the newest and then by `id`. The
  second key matters: two rows with the same time could otherwise change places between two
  requests, and an item would appear on two pages or on none.
- **A page after the last one is not an error.** The answer is 200 with no items and `next_page`
  `null`, because a deck can be deleted while a page is open. The client reads `total_pages` and
  goes back. `previous_page` is only `page - 1`, so it can point to a page that does not exist too.
- **The pages are numbered, not chained by a cursor.** When an item is added at the start of the
  list while a client reads, the next page can repeat one item. A client that scrolls without end
  drops an item that it already has, by `id`. A cursor would avoid the repetition, but it costs an
  encoded position in every answer, and the sizes of these lists do not need it.
- **The service returns the items and the total, and the router builds the page.** The service
  knows nothing about HTTP and schemas, so the router turns the items into schemas and calls
  `Page.create`.
- **The list of the due cards is not paged.** A graded card leaves that list, so the next request
  returns the next cards, and an offset would skip some. It keeps `limit` only.

The lists that use it are `GET /decks`, `GET /decks/{deck_id}/cards` and `GET /summary/decks`.
`GET /summary/due` returns two numbers and no list, so it has no pages.
The answer of each changed from a list to the object `Page`.

### Start-up check

[`core/startup.py`](../../backend/engram/core/startup.py) defines `check_startup()`, which calls
every settings function. A mistake in the configuration file then stops the application at
start-up, not at the first use of a setting. A new settings function must be added to it, and a
test fails if one is missing. The check does not connect to the database or to any other service.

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

## Features

A feature is a folder in `engram/features/`. It holds one part of the application, from the
database table to the endpoint. A feature has these files:

| File | Responsibility |
|:-----|:---------------|
| `models.py` | The SQLAlchemy models of the feature, which are subclasses of `Base` |
| `schemas.py` | The Pydantic models of the requests and the responses |
| `service.py` | The rules of the feature, as functions that take an `AsyncSession`; they know nothing about HTTP |
| `router.py` | The endpoints: it validates the input, calls the service and turns its results and errors into responses |

The router calls the service, and the service uses the models. The router never queries the
database itself. A response is described by a schema, not by a model, so a field such as
`password_hash` cannot leave the server by mistake.

Two modules collect the features, so that adding a feature changes neither `main.py` nor
`migrations/env.py`:

| Module | Content | Imported by |
|:-------|:--------|:------------|
| `features/api.py` | `api_router`, which includes the router of every feature, imported as `<feature>_router` | `main.py` |
| `features/models.py` | The model module of every feature, imported as `<feature>_models` | `migrations/env.py` |

A feature that is missing in `features/models.py` is invisible to autogenerate, which would then
propose to drop its table. A feature that is missing in `features/api.py` has no endpoints. Both
mistakes are silent, so `tests/features/test_aggregators.py` fails when a feature has a
`models.py` or a `router.py` that its module does not import.

A feature that only reads, such as `summary`, owns no table and has no `models.py`, so it appears
only in `features/api.py`.

To add a feature:

1. Create the folder `engram/features/<name>/` with the files above.
2. Import its model module in `features/models.py` as `<name>_models`.
3. Import its router in `features/api.py` as `<name>_router` and include it in `api_router`.
4. Write the migration, as the [backend setup](SETUP.md#changing-the-schema) describes.

### Users

The feature `users` registers a user, logs a user in, shows the current user and changes the names, the email
and the password. The table `users`
has these columns:

| Column | Type | Rule |
|:-------|:-----|:-----|
| `id` | `uuid` | The primary key; Python generates it |
| `email` | `varchar(254)` | Unique and always in lowercase; the check constraint `ck_users_email_lowercase` refuses any other value |
| `password_hash` | `varchar(255)` | The Argon2id hash; the password itself is never stored |
| `created_at` | `timestamptz` | The moment of registration; the database sets it |
| `terms_version` | `varchar(10)` | The accepted version of the legal documents; empty for older accounts |
| `terms_accepted_at` | `timestamptz` | When it was accepted; the check constraint `ck_users_terms_both_or_neither` fills both columns or neither |
| `first_name` | `varchar(100)` | Optional; empty until the user gives it |
| `last_name` | `varchar(100)` | Optional; empty until the user gives it |
| `token_version` | `integer` | The version that a token must carry; a change of the password raises it |
| `is_admin` | `boolean` | The admin role; `false` by default, changed only by the command of the feature `admin` |
| `blocked_at` | `timestamptz` | When an admin blocked the account; `null` for an account that is not blocked |
| `block_reason` | `varchar(500)` | Why; the check constraint `ck_users_block_both_or_neither` fills both columns or neither |

The endpoints are the contract between the backend and the frontend:

| Method and path | Authentication | Request | Success | Errors |
|:----------------|:---------------|:--------|:--------|:-------|
| `GET /auth/registration` | none | none | 200: `open` | none |
| `POST /auth/register` | none | JSON: `email`, `password` (8 to 128 characters), `terms_version` | 201: `id`, `email`, `first_name`, `last_name`, `is_admin` | 403: the registration is closed; 409: the email is registered; 422: invalid input, or `terms_version` is not current |
| `POST /auth/login` | none | Form: `username` (the email), `password` | 200: `access_token`, `token_type` (`bearer`) | 401: the email or the password is wrong; 403: the account is blocked |
| `GET /users/me` | `Authorization: Bearer <token>` | none | 200: `id`, `email`, `first_name`, `last_name`, `is_admin` | 401: no token, an invalid token, or a deleted user |
| `PATCH /users/me` | `Authorization: Bearer <token>` | JSON: `first_name`, `last_name` (both optional, at most 100 characters) | 200: as above | 401: as above; 422: invalid input |
| `PUT /users/me/email` | `Authorization: Bearer <token>` | JSON: `new_email`, `current_password` | 200: as above | 401; 409: the email is registered; 422: invalid input or a wrong password |
| `PUT /users/me/password` | `Authorization: Bearer <token>` | JSON: `current_password`, `new_password` (8 to 128 characters) | 200: a new `access_token`, `token_type` | 401; 422: invalid input or a wrong password |

The decisions behind them:

- **The registration can be closed.** With `registration_open = false` in the table `[auth]`,
  `POST /auth/register` answers 403 and creates nothing. Login and existing accounts are not
  affected. The key has no default, so a deployment that forgot it does not start.
- **One spelling of an email.** The service strips the whitespace and converts the email to
  lowercase, in registration and in login. Pydantic changes only the domain part of an address, so
  the service does the rest, and the check constraint makes the database refuse any other form.
- **No query before the insert.** `create_user` inserts the row and lets the unique constraint
  decide. A violation becomes `EmailAlreadyRegisteredError` and the answer 409. Two parallel
  requests with the same email cannot both succeed, which a query before the insert would not
  guarantee.
- **Registration needs the current terms.** The client sends the version that it showed, not a
  plain yes, so the stored value says what was accepted. `create_user` compares it with
  `current_version` of the feature `legal` and stores it with the time of the database. Another
  version is answered like a validation error of the field `terms_version`.
- **The same answer for two mistakes.** An unknown email and a wrong password both give the same
  401, so the answer does not tell which of the two is wrong.
- **The login is an OAuth2 form.** The field `username` holds the email, as the standard names it,
  so the Authorize button of the interactive documentation works.
- **Names change separately from the email and the password.** Only the fields that the client
  sends change, and `null` or an empty text removes a name. The names have no rule about letters,
  because apostrophes, spaces and every alphabet are normal in names. The email and the password
  are refused by this endpoint, because changing them needs the current password.
- **One access token.** The token lives for `access_token_expire_minutes`. There is no refresh
  token.
- **Every request looks up the user.** `get_current_user` in `dependencies.py` accepts a token only
  if its user exists and `ver` equals `token_version`. This costs one query for each request. In
  return a deleted user is refused at once, and a new password ends every earlier token. A token
  that has no `ver` counts as version 0. Other features use `get_current_user_id`.
- **A new password returns a new token.** The old token of the same request is ended too, so
  without the new one the user would be logged out by changing the password.
- **A change needs the current password.** An open browser is then not enough to take over an
  account. A wrong password is a 422 on the field and not a 401, which would tell the client to
  log out. There is no confirmation by email, so a mistyped new email can lock the user out.

The registration answers 409 for a known email, so a client can find out whether an address is
registered. Rate limiting and email verification are not part of this version,
so the number of guesses of a password is not limited.

### Decks

The feature `decks` lets a user keep named groups of cards. A deck belongs to one user and is
visible only to that user. The table `decks` has these columns:

| Column | Type | Rule |
|:-------|:-----|:-----|
| `id` | `uuid` | The primary key; Python generates it |
| `owner_id` | `uuid` | The foreign key to `users.id`; deleting the user deletes the decks (`ON DELETE CASCADE`) |
| `title` | `varchar(100)` | Not empty; the check constraint `ck_decks_title_not_empty` refuses an empty value |
| `description` | `varchar(1000)` | Never null; the default is an empty text |
| `created_at` | `timestamptz` | The moment of creation; the database sets it |

The constraint `uq_decks_owner_id_title` makes the title unique for one owner. Two users may have
a deck with the same title. The comparison is exact, so `Python` and `python` are two titles.

The endpoints need the header `Authorization: Bearer <token>`. A deck is described by `id`,
`title`, `description` and `created_at`.

| Method and path | Request | Success | Errors |
|:----------------|:--------|:--------|:-------|
| `POST /decks` | JSON: `title` (1 to 100 characters), `description` (optional, at most 1000) | 201: the deck | 401; 409: the title is taken; 422: invalid input |
| `GET /decks` | query: `page`, `page_size` (optional, see [Pagination](#pagination)) | 200: a page of the decks of the user, newest first | 401; 422: `page` or `page_size` |
| `GET /decks/{deck_id}` | none | 200: the deck | 401; 404 |
| `PATCH /decks/{deck_id}` | JSON: `title`, `description`, both optional | 200: the deck | 401; 404; 409: the title is taken; 422: invalid input |
| `DELETE /decks/{deck_id}` | none | 204: no body | 401; 404 |

The decisions behind them:

- **The owner comes from the token.** `owner_id` is never read from the body. The schemas of a
  request refuse a field that they do not declare (`extra="forbid"`), so a client that sends
  `owner_id` gets 422 and not a silent ignore. A misspelled field in a `PATCH` also gets 422.
- **One 404 for two cases.** The dependency `_get_owned_deck` looks for the deck by its id and its
  owner. A deck of another user and a deck that does not exist give the same answer, so the
  answer does not reveal which ids are in use. Every route that works on one deck uses it.
- **The unique title decides, as the email does.** `create_deck` and `update_deck` do not query
  before the write. They commit, and a violation of `uq_decks_owner_id_title` becomes
  `DeckTitleAlreadyExistsError` and the answer 409. The service reads the name of the violated
  constraint, because another violation, such as a foreign key, is not a problem of the title and
  is raised again.
- **A `PATCH` ignores a missing or `null` field.** Neither the title nor the description can be
  null, so `null` means that the field does not change. Sending the title that the deck already
  has is not a conflict.
- **No separate index on `owner_id`.** The unique constraint starts with `owner_id`, so its index
  already serves the query for the decks of a user.
- **No `relationship()` between `User` and `Deck`.** The service queries by `owner_id`, and the
  cascade is the work of the database. A relationship would add lazy loading, which fails in
  asynchronous code with `MissingGreenlet`.
- **The frontend warns before a delete.** The backend deletes the deck and its cards at once. The
  dialog that asks for a confirmation belongs to the frontend.

### Cards

The feature `cards` keeps the two sides of a flashcard and its scheduling state. A card belongs to
one deck, and the deck belongs to one user, so the owner of a card is found through the deck:
card, deck, user. The table `cards` has no `owner_id`. The table `cards` has these columns:

| Column | Type | Rule |
|:-------|:-----|:-----|
| `id` | `uuid` | The primary key; Python generates it |
| `deck_id` | `uuid` | The foreign key to `decks.id`; deleting the deck deletes its cards (`ON DELETE CASCADE`); the index `ix_cards_deck_id_due` over `deck_id` and `due` serves the list of a deck and the due cards |
| `front` | `varchar(2000)` | Not empty; the check constraint `ck_cards_front_not_empty` refuses an empty value |
| `back` | `varchar(2000)` | Not empty; the check constraint `ck_cards_back_not_empty` refuses an empty value |
| `ease_factor` | `double precision` | At least 1.3, the minimum of SM-2; the check constraint `ck_cards_ease_factor_minimum` refuses a lower value |
| `interval_days` | `integer` | Not negative; the check constraint `ck_cards_interval_days_not_negative` |
| `repetitions` | `integer` | Not negative; the check constraint `ck_cards_repetitions_not_negative` |
| `due` | `timestamptz` | The moment when the card is due for a review |
| `created_at` | `timestamptz` | The moment of creation; the database sets it |

Two cards of one deck may have the same front. The four columns of the scheduling state
(`ease_factor`, `interval_days`, `repetitions` and `due`) have no default in the database. The
scheduler decides the first state, so a default in the table would be a second copy of that
decision. A row without one of them is refused with a NOT NULL error.

The endpoints need the header `Authorization: Bearer <token>`. A card is described by `id`,
`deck_id`, `front`, `back`, `created_at`, `due`, `ease_factor`, `interval_days` and `repetitions`.

| Method and path | Request | Success | Errors |
|:----------------|:--------|:--------|:-------|
| `POST /decks/{deck_id}/cards` | JSON: `front` and `back` (1 to 2000 characters each) | 201: the card | 401; 404: the deck; 422: invalid input |
| `GET /decks/{deck_id}/cards` | query: `page`, `page_size` (optional) | 200: a page of the cards of the deck, newest first | 401; 404: the deck; 422: `page` or `page_size` |
| `GET /decks/{deck_id}/cards/due` | query: `limit` (optional, 1 to 20, default 10) | 200: a list of the cards of the deck that are due, the oldest due date first | 401; 404: the deck; 422: `limit` |
| `GET /cards/{card_id}` | none | 200: the card | 401; 404 |
| `PATCH /cards/{card_id}` | JSON: `front`, `back`, both optional | 200: the card | 401; 404; 422: invalid input |
| `DELETE /cards/{card_id}` | none | 204: no body | 401; 404 |

The decisions behind them:

- **The dependency goes from `cards` to `decks` and never back.** `cards.service` calls
  `decks.service.get_deck` to find out whether the deck belongs to the user, so the rule of
  ownership stays in one place. `decks` does not import `cards`. Two features that import each
  other fail with a partially initialized module, and neither can be tested alone. The models refer
  to each other by the text `"decks.id"`, which needs no import. The test
  `tests/features/test_dependencies.py` fails when another dependency appears.
- **One 404 for two cases.** A deck or a card of another user and one that does not exist give the
  same answer, so the answer does not reveal which ids are in use. The answers differ only in
  their text: `The deck was not found` and `The card was not found`.
- **`get_card` uses two queries on purpose.** It loads the card and then asks `get_deck` whether
  the deck belongs to the user. A single query with a join would copy the rule of ownership into
  a second place. The cost is one more short query.
- **The client cannot send the scheduling state.** The schemas of a request refuse every field that
  they do not declare, so `due`, `ease_factor`, `interval_days`, `repetitions` and `deck_id` in a
  body give 422. The service builds the first state with `new_card`, and `due` is the moment of
  creation, so a new card is due at once.
- **A `PATCH` changes the text and never the state.** A missing or `null` field does not change.
  Reviewing a card is a different action, and the feature [`reviews`](#reviews) has its own endpoint
  for it.
- **A page is `None` or a page.** `list_cards` returns `None` when the deck is not the user's
  (404, whatever the page), and a page with no items and the total 0 when the deck is the user's
  and has no cards (200).
- **The text is stripped.** A front or a back of spaces only is refused with 422.
- **A card is due when its `due` is not after now.** `list_due_cards` compares `due` with the
  current moment, so a card due exactly now is included. The moment is a parameter of the
  service, and the default is the clock of the server. The endpoint does not take it from the
  client, because a client that sets it could read the cards that are not due yet.
- **The most overdue card comes first.** The order is `due`, the oldest first, and `id` when two
  dates are equal. A card that has waited the longest is the most likely to be forgotten. The
  order is by the due date and not by the creation date, and the two differ after a review.
- **The limit replaces the offset.** `limit` is from 1 to 20, and the default is 10. A graded card
  gets a due date in the future and leaves the list, so the next request returns the next cards.
  An offset would skip the cards that moved up. A deck without due cards gives 200 and an empty
  list, and a deck that is not the user's gives 404, as the list of cards does.
- **One index serves the due cards and the cards of a deck.** The index `ix_cards_deck_id_due`
  starts with `deck_id`, so it also finds the cards of a deck for the list and for the delete of a
  deck. It replaced `ix_cards_deck_id`, which would only have been a second copy of its beginning.
  The naming convention names an index after all of its columns, so the two names differ.
- **One function reads a card for a change that depends on its state.** `get_card_for_update` reads
  the card with `FOR UPDATE`, so a second request for the same card waits until the first one
  commits or rolls back. Only then does it check the owner, with the same rule as `get_card`. The
  function is in `cards`, so the feature `reviews` imports `cards` and not `decks`. The query
  replaces the values of a card that the session has loaded before (`populate_existing`), so the
  caller sees the state that the lock protects.
- **The counts are not in the deck yet.** The counts of a deck (`card_count`, `due_count`) are not
  part of the deck. A later read-only module will provide them, so that `decks` does not import
  `cards`.

### Reviews

The feature `reviews` lets a user grade a card and keeps the history of the grades. A review changes
the scheduling state of the card and writes one row to the table `reviews`. A review is owned
through its card: review, card, deck, user. The table `reviews` has no `owner_id`. It has these
columns:

| Column | Type | Rule |
|:-------|:-----|:-----|
| `id` | `uuid` | The primary key; Python generates it |
| `card_id` | `uuid` | The foreign key to `cards.id`; deleting the card deletes its reviews (`ON DELETE CASCADE`), and so does the delete of its deck or of its user; the index `ix_reviews_card_id_reviewed_at` over `card_id` and `reviewed_at` serves the history of a card in the order of time |
| `grade` | `varchar(5)` | `again`, `hard`, `good` or `easy`; the check constraint `ck_reviews_grade_valid` refuses any other text |
| `reviewed_at` | `timestamptz` | The moment of the review; the application gives it |
| `ease_factor_before`, `ease_factor_after` | `double precision` | The ease factor of the card before and after the review; at least 1.3; the check constraints `ck_reviews_ease_factor_before_minimum` and `ck_reviews_ease_factor_after_minimum` |
| `interval_days_before`, `interval_days_after` | `integer` | The interval before and after; not negative; the check constraints `ck_reviews_interval_days_before_not_negative` and `ck_reviews_interval_days_after_not_negative` |
| `repetitions_before`, `repetitions_after` | `integer` | The repetitions before and after; not negative; the check constraints `ck_reviews_repetitions_before_not_negative` and `ck_reviews_repetitions_after_not_negative` |
| `due_before`, `due_after` | `timestamptz` | The due date of the card before and after the review |

The ten columns after `card_id` have no default in the database. The application takes them from
the card and from the scheduler, so a default would be a second copy of that decision.

The endpoint needs the header `Authorization: Bearer <token>`.

| Method and path | Request | Success | Errors |
|:----------------|:--------|:--------|:-------|
| `POST /cards/{card_id}/reviews` | JSON: `grade`, one of `again`, `hard`, `good` and `easy` | 201: the card with its new state, in the same form as in the feature `cards` | 401; 404: the card; 422: invalid input |

The decisions behind it:

- **The client sends only the grade.** The schema `ReviewCreate` refuses every other field, so `due`,
  `ease_factor`, `interval_days`, `repetitions`, `card_id` and a moment in a body give 422. The
  server clock gives the moment, and the scheduler computes the new state from the state of the
  card.
- **A review is one transaction.** `review_card` locks the card, asks the scheduler for the new
  state, changes the card, adds the review and commits once. If the insert of the review fails,
  the change of the card is not saved either, so the card and its history cannot disagree.
- **The card is locked first, so the history is a chain.** Two requests that grade the same card
  at the same time would both read the same old state, and both would compute from it. One result
  would be lost, and the two reviews would show the same state before. With the lock, the second
  request waits and reads the state that the first one wrote, so the state after one review is the
  state before the next one. The lock is held until the commit. The review makes no call to
  another service, so the wait is short.
- **The state before and after is stored with the review.** The history stays true if the
  scheduler changes later, and the reason for a due date can be shown without a new calculation.
- **A card can be reviewed before it is due.** There is no 409. The review stores the old due date
  in `due_before`, so an early review is visible in the history.
- **One 404 for two cases.** A card of another user and a card that does not exist give the same
  answer, `The card was not found`, and nothing is written.
- **The dependency goes from `reviews` to `cards`.** The service calls `get_card_for_update`, so
  the rule of ownership stays in `cards` and in `decks`. The list `ALLOWED` of
  `tests/features/test_dependencies.py` names the dependency.
- **A grade has two forms.** The request and the table use the lowercase names, and the scheduler
  uses the members of `Grade`, whose values are the SM-2 qualities. `ReviewCreate.to_grade`
  converts one to the other. The schema lists the four names itself, and a test checks that they
  are the names of `Grade`, so a new grade of the scheduler cannot be forgotten in one place.
- **The history has no endpoint yet.** The table is written and indexed for reading, but no
  endpoint reads it.

### Summary

The feature `summary` gives the pages that show many decks at once the numbers that no single
feature owns. The number of cards of a deck is about `cards`, but the deck belongs to `decks`, and
`decks` cannot import `cards`, because `cards` already imports `decks`. So `summary` is a
read-only feature that imports both, and neither of them knows it. It owns no table and has no
`models.py`, so it appears only in `features/api.py`. The numbers are counted at each request and
never stored, so a review, a new card or a delete cannot leave them stale.

Both endpoints need the header `Authorization: Bearer <token>`.

| Method and path | Request | Success | Errors |
|:----------------|:--------|:--------|:-------|
| `GET /summary/due` | none | 200: `due_count` and `deck_count`, the due cards of the user and the decks that hold them | 401 |
| `GET /summary/decks` | query: `page`, `page_size`, `due_only` (optional) | 200: a page of the decks of the user, newest first | 401; 422: `page` or `page_size` |

With `due_only=true` the list keeps only the decks with a due card, and `total` counts only these
decks. The filter is applied in the database before the page is cut, so a due deck is never hidden
on a later page. The default is `false`.

Each item has the fields of a deck and two numbers:

| Field | Type | Meaning |
|:------|:-----|:--------|
| `id`, `title`, `description`, `created_at` | | The same as in `DeckRead` of the feature `decks` |
| `card_count` | integer | The number of cards in the deck; zero for a deck without cards |
| `due_count` | integer | The number of cards that are due now; never greater than `card_count` |

The decisions behind it:

- **One query for the whole page.** The decks are joined to their cards with a left join and
  grouped by deck. A left join keeps a deck without cards, which an inner join would drop from the
  list. `count(cards.id)` skips the empty side of the join, while `count(*)` would give one for a
  deck without cards. A query for each deck would send one query more for every deck, so a test
  checks that the number of queries, which is two (the page and the total), does not depend on
  the number of decks or on the page size.
- **A card is due when `due <= now`**, the rule of the list of the due cards, with the boundary
  included. The server clock gives `now`, and the client cannot send it.
- **The path starts with `/summary`.** A path such as `/decks/summary` would meet
  `/decks/{deck_id}`, which reads the word as the id of a deck and answers 422.
- **The order and the owner are those of `GET /decks`.** The same page has the same decks in the
  same order, and the same `total`, which comes from `count_decks` of the feature `decks` and
  counts decks, not the rows of the join, so a deck with many cards counts once. The decks and the
  cards of other users are never listed or counted. A user without decks gets a page with no items.
- **The service returns a plain dataclass, `DeckSummary`.** The service knows nothing about HTTP
  and schemas. The schema `DeckSummaryRead` extends `DeckRead` and reads the dataclass by
  attribute.
- **The dependency goes from `summary` to `cards` and `decks` and never back.** The list `ALLOWED`
  of `tests/features/test_dependencies.py` names both.

### Legal

The feature `legal` serves the Terms of Service and the Privacy Policy. It has no table. The text
of both documents and the one version that they share are in
[`documents.json`](../../backend/engram/features/legal/documents.json), so a change of the wording
needs no change of the code.

| Module | Content |
|:-------|:--------|
| `documents.json` | The version and the two documents, each a title and a list of sections with paragraphs |
| `schemas.py` | `LegalRead` and its parts, which check the file and describe the response |
| `service.py` | `get_legal_documents`, which reads the file once, and `current_version` |
| `router.py` | `GET /legal`, open without a token |

- **The documents are in the backend.** The frontend shows what the endpoint returns, so the text
  that a visitor reads and the version that the backend knows cannot disagree.
- **The version is a date.** A change of either document changes it. Earlier texts are in the
  history of git.
- **Other features use `current_version`** and do not read the file.

### Settings

The feature `settings` stores the appearance settings of a user. It imports no other feature.

| Column | Type | Content |
|:-------|:-----|:--------|
| `user_id` | `uuid` | The primary key and the foreign key to `users.id`; deleting the user deletes the row |
| `theme` | `varchar(10)` | `system`, `light` or `dark` |
| `accent` | `varchar(10)` | `indigo`, `green`, `rose` or `amber` |
| `animations` | `varchar(10)` | `system` or `off` |

| Endpoint | Authentication | Request | Success | Errors |
|:---------|:---------------|:--------|:--------|:-------|
| `GET /settings` | token | none | 200: `theme`, `accent`, `animations` | 401 |
| `PATCH /settings` | token | JSON: any of the three fields | 200: all the settings | 401; 422: an unknown field or value |
| `DELETE /settings` | token | none | 200: the defaults | 401 |

- **No row means the defaults.** They are written once, in `service.py`, so an old account needs
  no data and a reset only deletes the row.
- **A change is one statement.** `INSERT ... ON CONFLICT DO UPDATE` creates the row or changes
  the named columns, so two requests at the same moment cannot collide.

### Admin

The feature `admin` holds the administration. It has no table of its own, because it works on the
accounts of the feature `users`. A command on the server creates an account and grants and revokes
the admin role:

```text
python -m engram.features.admin.cli create <email>
python -m engram.features.admin.cli grant <email>
python -m engram.features.admin.cli revoke <email>
```

The role cannot be changed through the API, so a stolen token cannot create an admin. The command
needs access to the server and to its configuration file. `grant` and `revoke` work only for an
account that exists. `create` asks for the password without showing it.

The endpoints under `/admin` need the token of an admin. A request without a valid token is
answered with 401 and a request of another user with 403. The role is read from the database in
every request, so revoking it takes effect at once.

| Endpoint | Result |
| --- | --- |
| `GET /admin/users` | A page of accounts: id, email, names, registration time, admin flag |
| `POST /admin/users` | A new account from an email, a password and optional names |
| `DELETE /admin/users/{id}` | 204. The account and all its data are removed |
| `PUT /admin/users/{id}/block` | The account, blocked with the `reason` of the body |
| `DELETE /admin/users/{id}/block` | The account without a block |

A block stores its time and its reason, which has 1 to 500 characters. It raises `token_version`,
so every token of the account is refused at once, and unblocking does not bring them back.
`POST /auth/login` answers a blocked account with 403 and the reason, but only after the right
password, so nobody else learns of the block. An admin account is answered with 409.

Deleting an account removes its decks, cards, reviews and settings through the foreign keys of the
database. An unknown id is answered with 404. An admin account is answered with 409 and stays, so a
stolen token cannot remove an admin: the role must first be revoked with the command.

Both ways of creating an account work while the registration is closed. They store no acceptance
of the terms, because nobody can accept them for another person, and the new account is never an
admin.

The list takes `page` and `page_size` like the other lists, and two more parameters:

- `search` is a part of an email or of a full name. Case is ignored, and `%` and `_` stand for
  themselves.
- `sort` is `newest` (the default), `oldest`, `name_asc` or `name_desc`. Accounts without a first
  name come last in both orders by name, and
  accounts with equal names follow their email.

The administration does not read decks, cards or reviews.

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
compares with the database to write a migration. It imports `engram.features.models`, which
imports the model module of every feature, so `Base.metadata` knows every table, and a new
feature does not change `env.py`. The offline mode (`--sql`) is not supported. The commands and
the steps of a schema change are in the [backend setup](SETUP.md#database-migrations).

The first migration, `create users table`, creates the table `users`. The second, `create decks
table`, creates the table `decks`, which needs `users`. The third, `create cards table`,
creates the table `cards` and the index on `deck_id`, and it needs `decks`. The fourth, `add due
index to cards`, replaces that index by one over `deck_id` and `due`, for the query of the due
cards. The fifth, `create reviews table`, creates the table `reviews` and its index, and it needs
`cards`. The sixth, `add accepted terms to users`, adds the accepted version of the legal
documents and its time to `users`. The seventh, `create user settings table`, creates the
table `user_settings`, which needs `users`. The eighth, `add names to users`, adds the
optional first and last name to `users`. The ninth, `add token version
to users`, adds the version of the tokens to `users`.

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

The [CI](SETUP.md#continuous-integration) runs these checks on every pull request.

| Property | Where it is checked |
|:---------|:--------------------|
| The scheduler imports only the standard library | `tests/scheduler/test_isolation.py` |
| A state is immutable and its `due` is timezone-aware | `tests/scheduler/test_models.py` |
| The SM-2 results are correct | `tests/scheduler/test_sm2.py`, with results calculated by hand |
| The configuration is validated and its secrets stay hidden | `tests/core/test_config.py` |
| The secret key is long enough and only one algorithm is allowed | `tests/core/test_config.py` |
| An origin has the form that a browser sends, the wildcard is refused, and the table `[cors]` is required | `tests/core/test_config.py`, `tests/core/test_startup.py` |
| Only the listed origins, methods and headers get CORS headers, credentials are not allowed, and every method of the API is allowed | `tests/core/test_cors.py` |
| Passwords are hashed and verified in a thread pool | `tests/core/test_security.py` |
| A token is accepted only with the right signature, algorithm, expiry and claims | `tests/core/test_security.py` |
| A request without a valid token gets 401 | `tests/features/users/test_dependencies.py` |
| The start-up stops on an invalid file, and every settings function is checked | `tests/core/test_startup.py`, `tests/test_lifespan.py` |
| The engine and the sessions are built correctly | `tests/core/test_database.py` |
| The engine and a session connect to a real PostgreSQL server | `tests/core/test_database_connection.py`, with a service container in the CI |
| Every migration applies to an empty database | `migrations` session in the `Tests` job of the CI |
| The lifespan keeps the engine in the state, disposes it, and refuses an invalid file | `tests/test_lifespan.py` |
| The naming convention of `Base` gives the expected names | `tests/core/test_database.py` |
| Every feature is registered in `features/api.py` and `features/models.py`, and its endpoints are served | `tests/features/test_aggregators.py` |
| The table `users` refuses a duplicate email and an email in uppercase | `tests/features/users/test_models.py`, with a real database |
| Registration stores a hash, normalizes the email and refuses a duplicate; the login checks the password | `tests/features/users/test_service.py` |
| The endpoints follow the contract: the status codes, no hash in a response, the same 401 for an unknown email and a wrong password, 401 for a deleted user and an old token version, and the changes of the email and the password | `tests/features/users/test_router.py` |
| The tables `decks` and `cards` refuse what their constraints forbid, and a delete cascades from the user to the cards | `tests/features/decks/test_models.py`, `tests/features/cards/test_models.py`, with a real database |
| The scheduling columns of `cards` have no default in the database | `tests/features/cards/test_models.py`: a row is inserted with plain SQL, because an ORM object would send NULL and hide a default |
| The cards of a deck are created, listed, read, changed and deleted by the owner only; the client cannot send the state | `tests/features/cards/test_service.py`, `tests/features/cards/test_router.py`, with two users |
| The due cards are the cards with a due date not after now, the most overdue first, cut by the limit, from one deck only; the client cannot send the moment | `tests/features/cards/test_service.py`, `tests/features/cards/test_router.py`, with two users |
| The table `cards` has the index over `deck_id` and `due` and no other one, and the planner uses it for both queries by deck | `tests/features/cards/test_models.py`, with a real database |
| The table `reviews` refuses what its constraints forbid, has no default on its state columns, has the index over `card_id` and `reviewed_at` that the planner uses, and a delete cascades from the card, the deck and the user | `tests/features/reviews/test_models.py`, with a real database |
| The request body accepts only the four grade names, and they are the names of the scheduler `Grade` | `tests/features/reviews/test_schemas.py` |
| A review gives the SM-2 result that was calculated by hand for each grade, stores the state before and after, and the reviews of a card form one chain | `tests/features/reviews/test_service.py` |
| A review changes the card and writes the review together or not at all | `tests/features/reviews/test_service.py`: the insert is made to fail, and the card must keep its old state |
| A card is reviewed by its owner only, an invalid grade or an extra field gives 422, and a request without a token gives 401 | `tests/features/reviews/test_router.py`, with two users |
| A card is read with `FOR UPDATE` and with the state that the database has | `tests/features/cards/test_service.py` |
| A second review of the same card waits for the lock and starts from the state that the first one wrote | `tests/features/reviews/test_concurrency.py`, with two real connections |
| An index over several columns is named after all of them | `tests/core/test_database.py` |
| The features depend on each other only in the allowed direction, with no cycle | `tests/features/test_dependencies.py` |
| The summary counts the cards and the due cards of each deck in one query, keeps a deck without cards, counts the boundary as due, and never counts the data of another user | `tests/features/summary/test_service.py`, `tests/features/summary/test_router.py`, with a real database |
| The endpoint of the summary follows the contract: the fields, the order of `GET /decks`, the changes after a review, a delete and a new card, 401, and a moment that the client cannot choose | `tests/features/summary/test_router.py`, with two users |
| A list is cut into pages: the limit and the offset are right, the numbers of a page are worked out, a value outside the range gives 422, a page after the last one is empty, and walking all the pages gives every item once, in one order even for equal times | `tests/core/test_pagination.py`, and the `test_service.py` and `test_router.py` of `decks`, `cards` and `summary` |
| The list of the summaries and the list of the decks give the same decks and the same total on the same page | `tests/features/summary/test_service.py`, `tests/features/summary/test_router.py` |
| The tests of the features leave no row in the database | `tests/features/conftest.py`: each test runs in a transaction that is rolled back; only `test_concurrency.py` commits, because it needs two connections, and it deletes its user at the end |
| The migration files are linted and formatted | `lint` session: Ruff on `migrations/` |
| All the code is typed | `types` session: mypy in strict mode |
| Every object has a docstring | `docstrings` session: interrogate at 100% |
