"""Add public numeric number to communities

Revision ID: 0095
Revises: 0094
Create Date: 2026-11-14 00:00:00.000000

Ссылки на пространства должны быть короткими и читаемыми:
/space/1 вместо /space/<uuid>. UUID остаётся первичным ключом, а
number — публичный порядковый номер, который выдаёт последовательность.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0095'
down_revision: Union[str, None] = '0094'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'communities',
        sa.Column('number', sa.Integer(), nullable=True),
    )

    op.execute(
        "CREATE SEQUENCE IF NOT EXISTS communities_number_seq "
        "OWNED BY communities.number"
    )

    # Существующие пространства нумеруем в порядке создания. COALESCE
    # нужен на случай, если таблица пустая: setval(..., 0) недопустим.
    op.execute(
        """
        WITH numbered AS (
            SELECT id, row_number() OVER (ORDER BY created_at, id) AS num
            FROM communities
        )
        UPDATE communities AS c
        SET number = numbered.num
        FROM numbered
        WHERE c.id = numbered.id
        """
    )

    op.execute(
        "ALTER TABLE communities "
        "ALTER COLUMN number SET DEFAULT nextval('communities_number_seq')"
    )
    op.execute(
        "ALTER TABLE communities ALTER COLUMN number SET NOT NULL"
    )
    op.execute(
        "SELECT setval('communities_number_seq', "
        "COALESCE((SELECT MAX(number) FROM communities), 0) + 1, false)"
    )
    op.create_unique_constraint(
        'uq_communities_number', 'communities', ['number']
    )


def downgrade() -> None:
    op.drop_constraint('uq_communities_number', 'communities', type_='unique')
    op.drop_column('communities', 'number')
    op.execute('DROP SEQUENCE IF EXISTS communities_number_seq')
