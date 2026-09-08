"""Add LAN tournament support: is_lan on tournaments, is_guest/guest_tournament_id on users

Revision ID: 0090
Revises: 0088
Create Date: 2026-09-07 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0090'
down_revision: Union[str, None] = '0088'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'tournaments',
        sa.Column('is_lan', sa.Boolean(), nullable=False, server_default=sa.false()),
    )

    op.add_column(
        'users',
        sa.Column('is_guest', sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        'users',
        sa.Column('guest_tournament_id', sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        'fk_users_guest_tournament_id_tournaments',
        'users', 'tournaments',
        ['guest_tournament_id'], ['id'],
    )
    op.create_index(
        'ix_users_unique_guest_name_per_tournament',
        'users',
        ['guest_tournament_id', 'name'],
        unique=True,
        postgresql_where=sa.text('guest_tournament_id IS NOT NULL'),
    )


def downgrade() -> None:
    op.drop_index('ix_users_unique_guest_name_per_tournament', table_name='users')
    op.drop_constraint('fk_users_guest_tournament_id_tournaments', 'users', type_='foreignkey')
    op.drop_column('users', 'guest_tournament_id')
    op.drop_column('users', 'is_guest')
    op.drop_column('tournaments', 'is_lan')
