"""Add users.username_changed_at for username change cooldown

Revision ID: 0094
Revises: 0093
Create Date: 2026-11-12 00:00:00.000000

Никнейм можно менять не чаще одного раза в 15 минут. Для проверки храним
момент последней смены; NULL означает, что пользователь ещё не менял никнейм.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0094'
down_revision: Union[str, None] = '0093'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'users',
        sa.Column(
            'username_changed_at',
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column('users', 'username_changed_at')
