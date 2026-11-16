"""Add users.about and users.social_links

Revision ID: 0098
Revises: 0097
Create Date: 2026-11-16 00:00:00.000000

Публичный профиль получает два новых поля:

* ``about`` — свободный текст «Информация о себе» (до 500 символов);
* ``social_links`` — упорядоченный JSON-список ссылок (до 5 штук).

Оба поля необязательные: для существующих пользователей они остаются NULL.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0098'
down_revision: Union[str, None] = '0097'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'users',
        sa.Column('about', sa.Text(), nullable=True),
    )
    op.add_column(
        'users',
        sa.Column('social_links', sa.JSON(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('users', 'social_links')
    op.drop_column('users', 'about')
