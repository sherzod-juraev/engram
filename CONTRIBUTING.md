# Contributing

engram is a personal portfolio project: a flashcard web application that schedules reviews with
spaced repetition. This file covers the first steps and the rules for issues, branches, commits
and pull requests. The detailed guides are listed in [development/README.md](development/README.md).

## Quick start

The backend is managed with [uv](https://docs.astral.sh/uv/). Run the commands in the `backend/`
folder.

```bash
git clone https://github.com/sherzod-juraev/engram.git
cd engram/backend
uv sync --group nox
uv run nox
```

`uv sync` creates `.venv` and installs the exact versions from `uv.lock`. `nox` runs the quality
checks in isolated virtual environments, in the same way as the CI. See
[backend setup](development/backend/CHECKS.md#nox-sessions) for the sessions.

## Workflow

Every change follows the same five steps:

1. Open an **issue** from one of the templates.
2. Create the **branch** from the "Development" section of the issue.
3. Make small, focused **commits** on that branch.
4. Open a **pull request** into `main` that closes the issue.
5. **Merge** after the checks pass, and delete the branch.

> [!IMPORTANT]
> Do not commit directly to `main`. The only exception was the initial setup of the repository.

## Issues

Use one of the templates: Feature, Task or Bug. Blank issues are disabled.

- The title follows the style of the commits, for example `feat(scheduler): implement the sm-2
  algorithm`.
- The body has a summary, the tasks and the acceptance criteria.
- The label follows the kind of work: `enhancement` for a feature, `chore` for a task, `bug` for a
  bug and `documentation` for documentation.
- Every issue belongs to a milestone.

## Branches

A branch is named `<issue number>-<short name>`, for example `19-sm2-algorithm`. GitHub creates it
from the "Development" section of the issue. A branch lives for one issue and is deleted after the
merge.

## Commits

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.

| Type       | Use it for                                              |
|:-----------|:--------------------------------------------------------|
| `feat`     | New behavior                                            |
| `fix`      | A bug fix                                               |
| `docs`     | Documentation only                                      |
| `style`    | Formatting that does not change the meaning of the code |
| `refactor` | A change that is neither a feature nor a bug fix        |
| `test`     | Adding or changing tests                                |
| `build`    | Dependencies and build tools                            |
| `ci`       | The CI configuration                                    |
| `chore`    | Other maintenance                                       |

The scope is `backend`, `frontend`, `scheduler` or `repo`. The summary is in the imperative mood,
in lowercase, and has no final period. Every commit message ends with a `Co-Authored-By` line,
because Claude writes the code of this project together with its author.

```text
feat(scheduler): implement the sm-2 algorithm

Compute the ease factor, the repetitions, the interval and the due date after a review.

Co-Authored-By: Claude <noreply@anthropic.com>
```

## Pull requests

- The pull request uses the template: a summary, the changes and how they were tested.
- The body ends with `Closes #<issue number>`, so that the merge closes the issue.
- The checks of GitHub Actions, [backend](.github/workflows/backend.yml) and
  [frontend](.github/workflows/frontend.yml), must pass before the merge. They are the same checks
  that run locally: the nox sessions of the backend and the npm scripts of the frontend.

## License

By contributing, you agree that your work is licensed under the
[GNU Affero General Public License v3.0](LICENSE).
