"""add block columns to users

Adds ``blocked_at`` and ``block_reason``. Both are empty for every existing account, so nobody
becomes blocked. The check constraint fills both columns or neither. Alembic does not detect a
check constraint on an existing table, so it is written by hand. PostgreSQL removes it together
with the columns, so ``downgrade`` does not name it.

Revision ID: e6e1ca0927c0
Revises: dd24f9697fbd
Create Date: 2026-12-24 20:51:08.133275

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# The identifiers of this migration and of the migration before it.
revision: str = "e6e1ca0927c0"
down_revision: str | Sequence[str] | None = "dd24f9697fbd"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Apply the change."""
    op.add_column("users", sa.Column("blocked_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("block_reason", sa.String(length=500), nullable=True))
    op.create_check_constraint(
        "block_both_or_neither", "users", "(blocked_at IS NULL) = (block_reason IS NULL)"
    )


def downgrade() -> None:
    """Undo the change."""
    op.drop_column("users", "block_reason")
    op.drop_column("users", "blocked_at")
