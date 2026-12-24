# Backend core

## Configuration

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

## Database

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

## Security

[`core/security.py`](../../backend/engram/core/security.py) holds the building blocks of
authentication. It knows no database and no user model. The dependencies that need them are in
the feature [`users`](features/users.md).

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

## CORS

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

## Request logging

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

## Pagination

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

## Start-up check

[`core/startup.py`](../../backend/engram/core/startup.py) defines `check_startup()`, which calls
every settings function. A mistake in the configuration file then stops the application at
start-up, not at the first use of a setting. A new settings function must be added to it, and a
test fails if one is missing. The check does not connect to the database or to any other service.

## Lifespan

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
