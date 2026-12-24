"""add admin flag to users

Adds the column ``is_admin``. The server default makes every existing account an ordinary user.
The role is granted afterwards by the command of the feature ``admin``.

Revision ID: dd24f9697fbd
Revises: 652c6dfdd314
Create Date: 2026-12-24 14:46:31.637295

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# The identifiers of this migration and of the migration before it.
revision: str = "dd24f9697fbd"
down_revision: str | Sequence[str] | None = "652c6dfdd314"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Apply the change."""
    op.add_column(
        "users",
        sa.Column("is_admin", sa.Boolean(), server_default=sa.text("false"), nullable=False),
    )


def downgrade() -> None:
    """Undo the change."""
    op.drop_column("users", "is_admin")
