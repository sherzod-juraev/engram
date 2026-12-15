"""Define the local and continuous integration checks of the engram backend.

Run ``nox -l`` to list the sessions and ``nox`` to run the default ones.
"""

import nox

# The Python version of every session. It follows ``requires-python`` in pyproject.toml.
PYTHON = "3.13"

# The paths that Ruff and mypy check.
_SOURCE_PATHS = ["engram", "tests"]

# The sessions that ``nox`` runs without arguments.
nox.options.sessions = ["lint", "types", "tests"]
# uv creates the virtual environments, which is faster than ``venv``.
nox.options.default_venv_backend = "uv"
# A command that is not installed in the session environment is an error, instead of a silent
# use of the command of the system.
nox.options.error_on_external_run = True


def sync(session: nox.Session, *groups: str) -> None:
    """Install the locked dependencies and the given groups in the session environment.

    Parameters
    ----------
    session : nox.Session
        The session whose environment receives the packages.
    *groups : str
        The names of the dependency groups in ``pyproject.toml``.
    """
    session.run_install(
        "uv",
        "sync",
        "--locked",
        # Install only the listed groups, not the default group ``dev``.
        "--no-default-groups",
        *(f"--group={group}" for group in groups),
        # Install into the environment of the session, not into ``.venv``.
        env={"UV_PROJECT_ENVIRONMENT": session.virtualenv.location},
        external=True,
    )


@nox.session(python=PYTHON)
def lint(session: nox.Session) -> None:
    """Check the code style and the formatting with Ruff."""
    sync(session, "dev-lint")
    session.run("ruff", "check", *_SOURCE_PATHS, "noxfile.py")
    session.run("ruff", "format", "--check", *_SOURCE_PATHS, "noxfile.py")


@nox.session(python=PYTHON)
def types(session: nox.Session) -> None:
    """Check the types with mypy in strict mode."""
    # The tests import pytest, so mypy needs it to check them.
    sync(session, "dev-types", "dev-test")
    session.run("mypy", *_SOURCE_PATHS)


@nox.session(python=PYTHON)
def tests(session: nox.Session) -> None:
    """Run the tests with pytest.

    Arguments after ``--`` go to pytest, for example ``nox -s tests -- -k health``.
    """
    sync(session, "dev-test")
    session.run("pytest", *session.posargs)
