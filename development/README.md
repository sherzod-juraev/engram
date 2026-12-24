# Development guides

Guides for the maintainers of engram. The entry point for contributors is
[CONTRIBUTING.md](../CONTRIBUTING.md).

| Guide | Read it when |
|:------|:-------------|
| [Backend architecture](backend/ARCHITECTURE.md) | learning how the backend is built; it links a document for each topic and feature |
| [Backend setup](backend/SETUP.md) | setting up the environment and running the application |
| [Backend checks](backend/CHECKS.md) | running the checks, changing dependencies or reading the CI |
| [Backend conventions](backend/CONVENTIONS.md) | writing code, docstrings or tests |
| [Backend project structure](backend/STRUCTURE.md) | looking for a folder |
| [Frontend architecture](frontend/ARCHITECTURE.md) | learning how the frontend is built; it links a document for each feature |
| [Frontend setup](frontend/SETUP.md) | installing Node.js and running the application |
| [Frontend checks](frontend/CHECKS.md) | running the checks and writing tests |
| [Frontend project structure](frontend/STRUCTURE.md) | looking for a folder |

## Repository layout

```text
engram/
├── .github/
│   ├── ISSUE_TEMPLATE/         # Issue forms: bug, feature and task
│   ├── workflows/              # CI: backend.yml runs the nox sessions, frontend.yml the npm checks
│   ├── dependabot.yml          # Weekly dependency updates
│   └── pull_request_template.md
├── backend/                    # The FastAPI application and the scheduler
├── development/                # Guides for the maintainers
├── frontend/                   # The React application
├── CONTRIBUTING.md             # Entry point for contributors
├── LICENSE                     # GNU Affero General Public License v3.0
└── README.md                   # Project overview
```

The folders of `backend/` are in the [backend project structure](backend/STRUCTURE.md), and those
of `frontend/` in the [frontend project structure](frontend/STRUCTURE.md).
