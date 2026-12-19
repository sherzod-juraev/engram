# Backend conventions

## Code

- The code is organized by **feature**, not by layer. A feature keeps its models, schemas, routes
  and services together in one folder.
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

> [!IMPORTANT]
> A type that FastAPI, Pydantic or SQLAlchemy reads at run time must stay a normal import. These
> libraries evaluate the annotations of routes, schemas and models, so a type in a
> `TYPE_CHECKING` block would fail when the code runs.

## Database

### Names

- A table has a plural name in `snake_case`: `users`, `decks`, `cards`, `review_logs`. The model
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
| Unique constraint | `uq_<table>_<column>` | `uq_users_email` |
| Check constraint | `ck_<table>_<name given in the model>` | `ck_decks_title_not_empty` |
| Index | `ix_<table>_<column>` | `ix_decks_title` |

- Every model is a subclass of `Base`.

### Migrations

- A change of a model comes with its migration in the same pull request.
- A migration file is source code and is committed. Run `alembic revision --autogenerate` on your
  own computer, once. Never generate a migration on a server.
- Read the generated file before the commit. Remove what is wrong, and check every `drop_` call.
- The model module of a feature is imported in `migrations/env.py`. Without the import,
  autogenerate would propose to drop the table of the feature.
- A rename of a table or a column is written by hand with `op.rename_table` or
  `op.alter_column(..., new_column_name=...)`. Autogenerate would drop the old one and create a new
  one, and the data would be lost.
- Every migration has a working `downgrade`.
- A migration that was merged is never edited. A correction is a new migration.
- The folder `migrations/` has no docstrings, and mypy and interrogate skip it. Ruff still checks
  and formats it.

## Docstrings

- The style is [numpy](https://numpydoc.readthedocs.io/en/latest/format.html). Ruff checks it with
  the `D` rules.
- Every object has a docstring: a module, an `__init__.py`, a class, a method, a magic method and
  a private function. Interrogate fails when the coverage is below 100%.
- The first line is a short sentence in the imperative mood that ends with a period.
- A function lists its `Parameters`, `Returns` and `Raises`. A dataclass or an enum lists its
  `Attributes`.
- A constant has a comment, not a docstring.
- Tests have no docstrings.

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
- Run one test with `uv run nox -s tests -- -k <name>`.
