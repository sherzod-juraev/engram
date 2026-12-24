# Backend project structure

The folders and what they hold. A module describes itself in its docstring.

```text
backend/
├── engram/
│   ├── core/          # Configuration, database, security, CORS, logging, pagination, start-up
│   ├── features/      # One package for each feature, with api.py and models.py that collect them
│   │   ├── admin/     # The administration of accounts, its endpoints and its command; no model
│   │   ├── cards/
│   │   ├── decks/
│   │   ├── legal/     # documents.json holds the text and the version; no model
│   │   ├── reviews/
│   │   ├── settings/
│   │   ├── summary/   # Read-only; no model
│   │   └── users/
│   ├── scheduler/     # The SM-2 scheduler: pure Python
│   └── main.py        # The FastAPI application, its lifespan and the health endpoint
├── migrations/        # Alembic; one file in versions/ for each change of the schema
├── tests/             # Mirrors engram/
├── docker/            # The entry point of the container and the script that creates engram_test
├── config.example.toml
├── Dockerfile
├── noxfile.py         # The nox sessions
└── pyproject.toml     # Project metadata, dependency groups and tool settings
```

A feature has `models.py`, `schemas.py`, `service.py` and `router.py`, as far as it needs them; see
[features](ARCHITECTURE.md#features).
