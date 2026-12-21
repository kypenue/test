"""Add match rating changes ledger

Revision ID: 0099
Revises: 0098
Create Date: 2026-12-21 00:00:00.000000

Журнал применённых к рейтингу изменений по матчам. Позволяет:
* не начислять рейтинг повторно при повторном сохранении результата;
* откатывать прежнее начисление при исправлении результата организатором;
* безопасно начислять рейтинг матчам, подтверждённым автоматически.

Одна строка на пару (матч, игровой аккаунт): old_rating -> new_rating и
счёт, для которого было применено изменение.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0099'
down_revision: Union[str, None] = '0098'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'match_rating_changes',
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('match_id', sa.UUID(), nullable=False),
        sa.Column('account_id', sa.Integer(), nullable=False),
        sa.Column('old_rating', sa.Float(), nullable=False),
        sa.Column('new_rating', sa.Float(), nullable=False),
        sa.Column('home_score', sa.Integer(), nullable=False),
        sa.Column('guest_score', sa.Integer(), nullable=False),
        sa.Column(
            'is_legacy',
            sa.Boolean(),
            server_default=sa.text('false'),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ['match_id'],
            ['series_matches.id'],
            ondelete='CASCADE',
        ),
        sa.ForeignKeyConstraint(
            ['account_id'],
            ['gamers.id'],
            ondelete='CASCADE',
        ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'match_id',
            'account_id',
            name='uq_match_rating_changes_match_account',
        ),
    )
    op.create_index(
        'ix_match_rating_changes_match_id',
        'match_rating_changes',
        ['match_id'],
    )
    op.create_index(
        'ix_match_rating_changes_account_id',
        'match_rating_changes',
        ['account_id'],
    )


def downgrade() -> None:
    op.drop_index(
        'ix_match_rating_changes_account_id',
        table_name='match_rating_changes',
    )
    op.drop_index(
        'ix_match_rating_changes_match_id',
        table_name='match_rating_changes',
    )
    op.drop_table('match_rating_changes')
