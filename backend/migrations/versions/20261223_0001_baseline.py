"""Baseline: full Unicode by default for every table created later.

XAMPP databases are often created with latin1 or utf8mb3, which cannot store emoji.
The collation is one that both MariaDB (XAMPP) and MySQL 8 support.

Revision ID: 0001_baseline
Revises:
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0001_baseline"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    connection = op.get_bind()
    name = connection.dialect.identifier_preparer.quote(connection.engine.url.database)
    op.execute(f"ALTER DATABASE {name} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")


def downgrade() -> None:
    """Nothing to undo: the previous character set is unknown, and utf8mb4 is a superset."""
