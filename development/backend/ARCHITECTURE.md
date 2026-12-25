# Backend architecture

This document describes the structure of the backend as it is built now. It does not describe
plans. A pull request that changes the structure also changes this document. The layout of the
whole repository is in the [development guides](../README.md#repository-layout).

## Parts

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
  Besides that there are nine: `cards` to `decks`, `reviews` to `cards`, `summary` to `cards`
  and `decks`, `users` to `legal`, and `admin` to `users`,
  `decks`, `cards` and `reviews`.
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
    admin --> decks
    admin --> cards
    admin --> reviews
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

## Documents

| Document | Content |
|:---------|:--------|
| [Core](core.md) | Configuration, database, security, CORS, logging, pagination and start-up |
| [Scheduler](scheduler.md) | The SM-2 algorithm |
| [Migrations](migrations.md) | How the database schema changes |
| [Users](features/users.md) | Registration, login, the account and its tokens |
| [Decks](features/decks.md) | Decks |
| [Cards](features/cards.md) | Cards and the due cards |
| [Reviews](features/reviews.md) | Grading a card and its history |
| [Summary](features/summary.md) | The numbers of cards and due cards |
| [Legal](features/legal.md) | Terms of Service and Privacy Policy |
| [Settings](features/settings.md) | Appearance settings |
| [Admin](features/admin.md) | The administration of accounts |
