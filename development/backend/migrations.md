# Migrations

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
to users`, adds the version of the tokens to `users`. The tenth, `add admin flag to users`, adds
the admin role. The eleventh, `add block columns to users`, adds the time and the reason of a
block.
