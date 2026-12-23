"""create user settings table

Store the appearance settings that a user has chosen. A user without a row has the defaults, so
the existing accounts need no data.

Revision ID: 9a4e2c7b1f53
Revises: 5c1d9a7e3b42
Create Date: 2026-12-23 21:50:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# The identifiers of this migration and of the migration before it.
revision: str = "9a4e2c7b1f53"
down_revision: str | Sequence[str] | None = "5c1d9a7e3b42"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create the table with one row for each user at most."""
    op.create_table(
        "user_settings",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("theme", sa.String(length=10), nullable=False),
        sa.Column("accent", sa.String(length=10), nullable=False),
        sa.Column("animations", sa.String(length=10), nullable=False),
        sa.CheckConstraint(
            "theme IN ('system', 'light', 'dark')", name=op.f("ck_user_settings_theme_known")
        ),
        sa.CheckConstraint(
            "accent IN ('indigo', 'green', 'rose', 'amber')",
            name=op.f("ck_user_settings_accent_known"),
        ),
        sa.CheckConstraint(
            "animations IN ('system', 'off')", name=op.f("ck_user_settings_animations_known")
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_user_settings_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", name=op.f("pk_user_settings")),
    )


def downgrade() -> None:
    """Drop the table. The chosen settings are lost, and every user has the defaults again."""
    op.drop_table("user_settings")
