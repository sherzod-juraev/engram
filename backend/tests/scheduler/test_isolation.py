from __future__ import annotations

import ast
import sys
from pathlib import Path

PACKAGE = Path(__file__).parents[2] / "engram" / "scheduler"
OWN_PACKAGE = "engram.scheduler"


def _imported_modules(path: Path) -> list[str]:
    """Return the absolute module names that a source file imports."""
    modules: list[str] = []
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            modules.extend(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
            modules.append(node.module)
    return modules


def test_the_package_has_source_files():
    # Guards the test below: with no files found, it would pass without checking anything.
    assert len(list(PACKAGE.glob("*.py"))) >= 3


def test_the_package_imports_only_the_standard_library_and_itself():
    for path in PACKAGE.glob("*.py"):
        for module in _imported_modules(path):
            top_level = module.split(".")[0]
            is_standard = top_level in sys.stdlib_module_names
            is_own = module == OWN_PACKAGE or module.startswith(OWN_PACKAGE + ".")
            assert is_standard or is_own, f"{path.name} imports {module}"
