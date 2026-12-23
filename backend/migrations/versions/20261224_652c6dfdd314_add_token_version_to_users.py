"""add token version to users

Store the version that an access token must carry. The server default gives every existing account
the version 0, so nobody is signed out by this migration.

Revision ID: 652c6dfdd314
Revises: 7daf5c7ba47f
Create Date: 2026-12-24 00:29:00.343040

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# The identifiers of this migration and of the migration before it.
revision: str = "652c6dfdd314"
down_revision: str | Sequence[str] | None = "7daf5c7ba47f"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add the column with the version of the tokens."""
    op.add_column(
        "users", sa.Column("token_version", sa.Integer(), server_default="0", nullable=False)
    )


def downgrade() -> None:
    """Drop the column. Tokens that a new password had ended work again until they expire."""
    op.drop_column("users", "token_version")
