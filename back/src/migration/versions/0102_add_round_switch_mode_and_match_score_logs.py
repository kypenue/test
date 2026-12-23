"""Add round switch mode for stages and match score change logs

Revision ID: 0102
Revises: 0101
Create Date: 2026-12-22 00:00:00.000000

* tournament_stages.round_switch_mode — MANUAL (по умолчанию) или AUTO.
  Существующие этапы остаются ручными.
* match_score_logs — append-only журнал изменений счёта и статуса матчей.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0102'
down_revision: Union[str, None] = '0101'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'tournament_stages',
        sa.Column(
            'round_switch_mode',
            sa.String(length=16),
            server_default='MANUAL',
            nullable=False,
        ),
    )

    op.create_table(
        'match_score_logs',
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('tournament_id', sa.Integer(), nullable=False),
        sa.Column('stage_id', sa.UUID(), nullable=True),
        sa.Column('series_id', sa.UUID(), nullable=True),
        sa.Column('match_id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('user_role', sa.String(length=32), nullable=True),
        sa.Column('action', sa.String(length=32), nullable=False),
        sa.Column('old_home_score', sa.Integer(), nullable=True),
        sa.Column('new_home_score', sa.Integer(), nullable=True),
        sa.Column('old_guest_score', sa.Integer(), nullable=True),
        sa.Column('new_guest_score', sa.Integer(), nullable=True),
        sa.Column('old_status', sa.String(length=64), nullable=True),
        sa.Column('new_status', sa.String(length=64), nullable=True),
        sa.ForeignKeyConstraint(['tournament_id'], ['tournaments.id']),
        sa.ForeignKeyConstraint(['stage_id'], ['tournament_stages.id']),
        sa.ForeignKeyConstraint(['series_id'], ['series.id']),
        sa.ForeignKeyConstraint(
            ['match_id'],
            ['series_matches.id'],
            ondelete='CASCADE',
        ),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        'ix_match_score_logs_tournament_id',
        'match_score_logs',
        ['tournament_id'],
    )
    op.create_index(
        'ix_match_score_logs_stage_id',
        'match_score_logs',
        ['stage_id'],
    )
    op.create_index(
        'ix_match_score_logs_series_id',
        'match_score_logs',
        ['series_id'],
    )
    op.create_index(
        'ix_match_score_logs_match_id',
        'match_score_logs',
        ['match_id'],
    )
    op.create_index(
        'ix_match_score_logs_user_id',
        'match_score_logs',
        ['user_id'],
    )


def downgrade() -> None:
    op.drop_index('ix_match_score_logs_user_id', table_name='match_score_logs')
    op.drop_index('ix_match_score_logs_match_id', table_name='match_score_logs')
    op.drop_index('ix_match_score_logs_series_id', table_name='match_score_logs')
    op.drop_index('ix_match_score_logs_stage_id', table_name='match_score_logs')
    op.drop_index('ix_match_score_logs_tournament_id', table_name='match_score_logs')
    op.drop_table('match_score_logs')
    op.drop_column('tournament_stages', 'round_switch_mode')
