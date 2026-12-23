"""Define the local and continuous integration checks of the engram backend.

Run ``nox -l`` to list the sessions and ``nox`` to run the default ones.
"""

import nox

# The Python version of every session. It follows ``requires-python`` in pyproject.toml.
PYTHON = "3.13"

# The paths that Ruff and mypy check.
_SOURCE_PATHS = ["engram", "tests"]
# The paths that only Ruff checks: the Alembic folder, where mypy and interrogate are not needed,
# and this file.
_RUFF_ONLY_PATHS = ["migrations", "noxfile.py"]
# The script that starts a container. mypy and interrogate check it too.
_CONTAINER_PATH = "docker"

# The sessions that ``nox`` runs without arguments.
nox.options.sessions = ["lint", "types", "docstrings", "tests"]
# uv creates the virtual environments, which is faster than ``venv``.
nox.options.default_venv_backend = "uv"
# A command that is not installed in the session environment is an error, instead of a silent
# use of the command of the system.
nox.options.error_on_external_run = True


def sync(session: nox.Session, *flags: str) -> None:
    """Install the locked environment into the session environment.

    Parameters
    ----------
    session : nox.Session
        The session whose environment receives the packages.
    *flags : str
        Further options of ``uv sync``. ``--group NAME`` adds a dependency group to the runtime
        dependencies of engram. ``--only-group NAME`` installs that group alone, which is enough
        for the tools that do not import the code, such as Ruff and interrogate.
    """
    session.run_install(
        "uv",
        "sync",
        "--locked",
        # Install only the groups that the caller names, not the default group ``dev``.
        "--no-default-groups",
        *flags,
        # Install into the environment of the session, not into ``.venv``.
        env={"UV_PROJECT_ENVIRONMENT": session.virtualenv.location},
        external=True,
    )


@nox.session(python=PYTHON)
def lint(session: nox.Session) -> None:
    """Check the code style and the formatting with Ruff."""
    sync(session, "--only-group", "dev-lint")
    session.run("ruff", "check", *_SOURCE_PATHS, *_RUFF_ONLY_PATHS, _CONTAINER_PATH)
    session.run("ruff", "format", "--check", *_SOURCE_PATHS, *_RUFF_ONLY_PATHS, _CONTAINER_PATH)


@nox.session(python=PYTHON)
def types(session: nox.Session) -> None:
    """Check the types with mypy in strict mode."""
    # The tests import pytest, so mypy needs it to check them.
    sync(session, "--group", "dev-types", "--group", "dev-test")
    session.run("mypy", "engram")
    session.run("mypy", "tests")
    session.run("mypy", _CONTAINER_PATH)


@nox.session(python=PYTHON)
def docstrings(session: nox.Session) -> None:
    """Check with interrogate that every object has a docstring."""
    sync(session, "--only-group", "dev-docstring")
    session.run("interrogate", "engram", _CONTAINER_PATH)


@nox.session(python=PYTHON)
def tests(session: nox.Session) -> None:
    """Run the tests with pytest.

    Arguments after ``--`` go to pytest, for example ``nox -s tests -- -k health``.
    """
    sync(session, "--group", "dev-test")
    session.run("pytest", *session.posargs)


@nox.session(python=PYTHON)
def migrations(session: nox.Session) -> None:
    """Apply all the migrations to the database that the configuration describes.

    The session is not in the default list, because it changes a database. The continuous
    integration runs it on an empty database. Alembic is a runtime dependency, so no group is
    needed.
    """
    sync(session)
    session.run("alembic", "upgrade", "head")
