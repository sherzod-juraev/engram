"""add names to users

Store the optional first and last name of a user. Both columns are nullable, so the existing
accounts need no data.

Revision ID: 7daf5c7ba47f
Revises: 9a4e2c7b1f53
Create Date: 2026-12-23 23:59:56.882302

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# The identifiers of this migration and of the migration before it.
revision: str = "7daf5c7ba47f"
down_revision: str | Sequence[str] | None = "9a4e2c7b1f53"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add the columns for the first and the last name."""
    op.add_column("users", sa.Column("first_name", sa.String(length=100), nullable=True))
    op.add_column("users", sa.Column("last_name", sa.String(length=100), nullable=True))


def downgrade() -> None:
    """Drop both columns. The stored names are lost."""
    op.drop_column("users", "last_name")
    op.drop_column("users", "first_name")
