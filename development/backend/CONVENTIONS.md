# Backend conventions

## Code

- The code is organized by **feature**, not by layer. A feature is a folder in `engram/features/`
  that keeps its models, schemas, service and router together. The router calls the service, the
  service uses the models, and the router never queries the database itself. The
  [architecture](ARCHITECTURE.md#features) describes how a feature is added.
- A feature imports another feature only in one direction, and only when the dictionary `ALLOWED` in
  `tests/features/test_dependencies.py` lists it. At present `cards` may import `decks`, because a
  card is owned through its deck, and `reviews` may import `cards`, because a review is owned through
  its card, and `summary` may import `cards` and `decks`, because it only reads their tables to
  count. The reverse import would be a cycle that fails with a partially
  initialized module. A new dependency is a decision: change the list and the
  [architecture](ARCHITECTURE.md#organization-by-feature) in the same pull request. When a feature
  needs data of the features that depend on it, such as the number of cards of a deck, a third
  read-only module imports both, and the lower feature stays unaware of it. The module
  `summary` is such a module.
- A response is described by a schema, never by a model, so a secret field cannot leave the server.
- A list endpoint returns a `Page` of `engram.core.pagination`, never a bare list, and reads `page`
  and `page_size` with `get_page_params`. The service takes a `PageParams`, applies `limit` and
  `offset`, and returns the items with the total from a separate `count` query. The order of a list
  ends with a unique key (`created_at` from the newest, then `id`), because rows with the same time
  could otherwise change places between two pages. The router builds the page with `Page.create`.
- Where FastAPI re-exports a name of Starlette, such as `CORSMiddleware` or `run_in_threadpool`, the
  code imports it from `fastapi`. Starlette is a dependency of FastAPI and `pyproject.toml` does
  not declare it, so a direct import could break without warning when FastAPI changes it.
- A schema of a request sets `model_config = ConfigDict(extra="forbid")`. Pydantic ignores an
  unknown field by default, so a typo in a `PATCH` or an `owner_id` in a body would pass in
  silence. With `forbid`, the answer is 422. A schema of a response does not need it.
- A name at the top of a module that no other module imports starts with an underscore:
  `_SessionDep`, `_TITLE_CONSTRAINT`. The names without an underscore are the interface of the
  module, so a reader sees at once what the module offers.
- The tools check the code, so the style is not repeated here: Ruff formats it with lines of at
  most 100 characters, and mypy checks it in strict mode. Every function in `engram` has type
  annotations.
- A magic number gets a name. A constant is written in capital letters, and a comment explains
  where its value comes from.
- Dates and times are timezone-aware, in UTC. A naive `datetime` is rejected.
- A comment explains why the code does something, not what it does.
- The code, the comments, the docstrings and the documents are written in plain academic English,
  without contractions and without emoji.

### The scheduler

> [!IMPORTANT]
> `engram.scheduler` imports nothing outside the standard library, and nothing from the rest of
> engram. The test `tests/scheduler/test_isolation.py` fails when this rule is broken.

- The scheduler is pure: a function does not read the clock, the database or the network. The
  caller passes the current time, for example `schedule(state, grade, now)`.
- A state is a frozen dataclass. A function returns a new state and never changes the one it
  receives.

### Annotations

Every file that has annotations starts with `from __future__ import annotations`. An import that
only an annotation uses goes into an `if TYPE_CHECKING:` block:

```python
from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from datetime import datetime
```

Ruff checks this with the `TC` rules, so a misplaced import fails the lint. Some code must keep
a normal import, because a library reads its annotations at run time. The settings in
`pyproject.toml` handle both cases:

- A subclass of `pydantic.BaseModel` or of `Base` (the schemas and the models) is read by Pydantic
  and SQLAlchemy. Ruff knows these base classes, so it leaves their imports alone.
- FastAPI reads the annotations of the parameters of a route and of a dependency, for example
  `Request`, `UUID` or `Annotated[...]`. The `TC001` to `TC003` rules are off in
  `features/*/router.py`, `features/*/dependencies.py` and `core/database.py`. Put the import of such
  a type at the top of these files. The files of a service use `TYPE_CHECKING` as usual.

## Database

### Names

- A table has a plural name in `snake_case`: `users`, `decks`, `cards`, `reviews`. The model
  writes it explicitly with `__tablename__`.
- A column has a name in `snake_case`, in the singular: `ease_factor`, `due`.
- A foreign key column is the singular name of the table that it points to, followed by `_id`:
  `owner_id`, `deck_id`.
- A constraint or an index is never named by hand. `NAMING_CONVENTION` in
  `engram/core/database.py` gives the name:

| Object | Pattern | Example |
|:-------|:--------|:--------|
| Primary key | `pk_<table>` | `pk_users` |
| Foreign key | `fk_<table>_<column>_<referred table>` | `fk_decks_owner_id_users` |
| Unique constraint | `uq_<table>_<column 1>_<column 2>...`, with all its columns | `uq_users_email`, `uq_decks_owner_id_title` |
| Check constraint | `ck_<table>_<name given in the model>` | `ck_decks_title_not_empty` |
| Index | `ix_<table>_<column 1>_<column 2>...`, with all its columns | `ix_decks_title` |

- Every model is a subclass of `Base`.
- A model with a UUID primary key `id` takes it from `UUIDPrimaryKeyMixin`, and a model with
  `created_at` takes it from `CreatedAtMixin`, both in `engram/core/database.py`. The mixins come
  before `Base`: `class Deck(UUIDPrimaryKeyMixin, CreatedAtMixin, Base)`. A column that only one
  model has stays in that model.
- A column that has a unique constraint at its start needs no index of its own. The index of the
  constraint serves the lookups, so `decks` has no `ix_decks_owner_id`.

### Migrations

- A change of a model comes with its migration in the same pull request.
- A migration file is source code and is committed. Run `alembic revision --autogenerate` on your
  own computer, once. Never generate a migration on a server.
- Read the generated file before the commit. Remove what is wrong, and check every `drop_` call.
- The model module of a feature is imported in `engram/features/models.py` as `<feature>_models`.
  The file `migrations/env.py` imports only that module and does not change. Without the import,
  autogenerate would propose to drop the table of the feature, and a test fails when it is
  missing.
- The message of a revision has the form `<verb> <object>`: lowercase, in the imperative mood and
  short, for example `create users table`, `add deck description` or `drop unused index`. It
  becomes a part of the file name, which Alembic cuts at 40 characters, so a long message would be
  cut in the middle of a word. The docstring of the file explains the change in full sentences.
- A rename of a table or a column is written by hand with `op.rename_table` or
  `op.alter_column(..., new_column_name=...)`. Autogenerate would drop the old one and create a new
  one, and the data would be lost.
- Every migration has a working `downgrade`.
- A migration that was merged is never edited. A correction is a new migration.
- The folder `migrations/` is not required to have docstrings: mypy and interrogate skip it, and
  Ruff ignores the `D` rules there. Ruff still checks and formats it. A revision has a docstring
  anyway, because the reader of a migration needs to know why it exists.

## Docstrings

- The style is [numpy](https://numpydoc.readthedocs.io/en/latest/format.html). Ruff checks it with
  the `D` rules.
- Every object has a docstring: a module, an `__init__.py`, a class, a method, a magic method and
  a private function. Interrogate fails when the coverage is below 100%.
- The first line is a short sentence in the imperative mood that ends with a period.
- A function lists its `Parameters`, `Returns` and `Raises`. A dataclass or an enum lists its
  `Attributes`.
- A constant has a comment, not a docstring.
- A test needs no docstring. A short one that says what the test checks is welcome, and
  interrogate does not check the folder `tests/`.

## Tests

- The tests mirror the package: the tests of `engram/scheduler/sm2.py` are in
  `tests/scheduler/test_sm2.py`. Every folder of `tests/` has an `__init__.py`, so two files with
  the same name in different folders do not clash.
- A test file is named `test_*.py` or `*_test.py`, a test class `Test*` and a test function
  `test_*`. The name of a function says what it checks.
- Every warning is an error, so a new deprecation fails the run at once. A test that expects a
  warning uses `pytest.warns`.
- The expected result of a test comes from the specification or from a calculation by hand, never
  from the output of the code under test.
- A test with many cases uses `pytest.mark.parametrize`, and each case has an `id`.
- A test that needs the database uses the fixtures of `tests/features/conftest.py`: it runs in a
  transaction that is rolled back, so it leaves no row. It builds an email with `new_email()`, so
  it does not depend on another test or on a row that a person created by hand.
- A test of a coroutine is marked with `pytest.mark.anyio`. The HTTP tests use
  `httpx.AsyncClient`, not `TestClient`, because both must share one event loop with the
  connection of the test.
- A test of an endpoint that is limited to an owner uses two users, the fixtures `alice` and
  `bob`. The test shows that `bob` gets 404 for a resource of `alice`, and that the resource did
  not change.
- A default of the database is tested with plain SQL. An ORM object sends `NULL` for an attribute
  that was not set, so it hides a default of the table. Insert a row with `text(...)` that leaves
  the column out, and expect the NOT NULL error when the column must have no default.
- Inside one test transaction PostgreSQL `now()` does not change, so every row gets the same
  `created_at`. A test of an order sets `created_at` by hand.
- A test is checked by breaking the code on purpose: remove the owner filter or `extra="forbid"`
  and the test must fail.
- Run one test with `uv run nox -s tests -- -k <name>`.
