"""add accepted terms to users

Record which version of the legal documents a user accepted, and when. Both columns are empty for
the accounts that exist already, because these users never accepted anything, and a value made up
here would be false. The check constraint keeps the two columns together.

Revision ID: 5c1d9a7e3b42
Revises: 8ea32de18ab5
Create Date: 2026-12-23 13:45:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# The identifiers of this migration and of the migration before it.
revision: str = "5c1d9a7e3b42"
down_revision: str | Sequence[str] | None = "8ea32de18ab5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add the two columns and the constraint that fills both or neither."""
    op.add_column("users", sa.Column("terms_version", sa.String(length=10), nullable=True))
    accepted_at = sa.Column("terms_accepted_at", sa.DateTime(timezone=True), nullable=True)
    op.add_column("users", accepted_at)
    op.create_check_constraint(
        op.f("ck_users_terms_both_or_neither"),
        "users",
        "(terms_version IS NULL) = (terms_accepted_at IS NULL)",
    )


def downgrade() -> None:
    """Drop the constraint and the columns. The recorded acceptances are lost."""
    op.drop_constraint(op.f("ck_users_terms_both_or_neither"), "users", type_="check")
    op.drop_column("users", "terms_accepted_at")
    op.drop_column("users", "terms_version")
