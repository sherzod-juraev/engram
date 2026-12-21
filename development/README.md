# Development guides

Guides for the maintainers of engram. The entry point for contributors is
[CONTRIBUTING.md](../CONTRIBUTING.md).

| Guide | Read it when |
|:------|:-------------|
| [Backend architecture](backend/ARCHITECTURE.md) | learning how the backend is built |
| [Backend setup](backend/SETUP.md) | setting up the environment, running the application or running the checks |
| [Backend conventions](backend/CONVENTIONS.md) | writing code, docstrings or tests |
| [Frontend architecture](frontend/ARCHITECTURE.md) | learning how the frontend is built |
| [Frontend setup](frontend/SETUP.md) | installing Node.js, running the application or running the checks |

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

The file layout of `backend/` is in the [backend setup](backend/SETUP.md#project-structure), and the file layout of `frontend/` is in the [frontend setup](frontend/SETUP.md#project-structure).
