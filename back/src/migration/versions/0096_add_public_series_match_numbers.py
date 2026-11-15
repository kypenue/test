"""Add public series numbers and make match_number complete

Revision ID: 0096
Revises: 0095
Create Date: 2026-11-15 00:00:00.000000

Ссылки на серии и матчи должны быть короткими:
/tournaments/446/series/1/match/2.

Для этого:
* в series добавляется публичный number, уникальный внутри турнира;
* match_number заполняется у всех матчей и становится обязательным;
* для match_number добавляется уникальность внутри серии.

Существующие дубли match_number внутри серии перенумеровываются с
сохранением текущего порядка (сначала уже пронумерованные матчи, затем
старые записи без номера).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0096'
down_revision: Union[str, None] = '0095'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'series',
        sa.Column('number', sa.Integer(), nullable=True),
    )

    # Нумеруем серии внутри каждого турнира в порядке создания.
    op.execute(
        """
        WITH numbered AS (
            SELECT id, row_number() OVER (
                PARTITION BY tournament_id
                ORDER BY created_at, id
            ) AS num
            FROM series
        )
        UPDATE series AS s
        SET number = numbered.num
        FROM numbered
        WHERE s.id = numbered.id
        """
    )
    op.execute('ALTER TABLE series ALTER COLUMN number SET NOT NULL')
    op.create_unique_constraint(
        'uq_series_tournament_number', 'series', ['tournament_id', 'number']
    )

    # Перенумеровываем матчи внутри серии: сначала сохраняем текущий
    # порядок (1, 2, 3...), затем добавляем старые записи без номера.
    op.execute(
        """
        WITH numbered AS (
            SELECT id, row_number() OVER (
                PARTITION BY series_id
                ORDER BY match_number NULLS LAST, created_at, id
            ) AS num
            FROM series_matches
            WHERE series_id IS NOT NULL
        )
        UPDATE series_matches AS m
        SET match_number = numbered.num
        FROM numbered
        WHERE m.id = numbered.id
        """
    )

    # Старые матчи без серии не участвуют в коротких ссылках, но
    # NOT NULL должен выполняться и для них. Даём им сквозные номера:
    # уникальность проверяется в паре с series_id, а он у них NULL.
    op.execute(
        """
        WITH numbered AS (
            SELECT id, row_number() OVER (ORDER BY created_at, id) AS num
            FROM series_matches
            WHERE series_id IS NULL
        )
        UPDATE series_matches AS m
        SET match_number = numbered.num
        FROM numbered
        WHERE m.id = numbered.id
        """
    )
    op.execute(
        'ALTER TABLE series_matches ALTER COLUMN match_number SET NOT NULL'
    )
    op.create_unique_constraint(
        'uq_match_series_number',
        'series_matches',
        ['series_id', 'match_number'],
    )


def downgrade() -> None:
    op.drop_constraint(
        'uq_match_series_number', 'series_matches', type_='unique'
    )
    op.alter_column(
        'series_matches',
        'match_number',
        existing_type=sa.Integer(),
        nullable=True,
    )
    op.drop_constraint(
        'uq_series_tournament_number', 'series', type_='unique'
    )
    op.drop_column('series', 'number')
