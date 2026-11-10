"""Fix inconsistent location for user Serhii

Revision ID: 0093
Revises: 0092
Create Date: 2026-11-10 00:00:00.000000

У пользователя Serhii (id 1118) в профиле стояла пара
«Великобритания, Одесса». Одесса находится в Украине, поэтому
исправляем страну на Украину. Город не трогаем.

UPDATE выполняется только если профиль всё ещё содержит исходную
пару — повторный запуск и ручные правки пользователя не затрагиваются.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0093'
down_revision: Union[str, None] = '0092'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            UPDATE users
            SET country = :new_country
            WHERE id = :user_id
              AND username = :username
              AND country = :old_country
              AND city = :city
            """
        ).bindparams(
            new_country='Украина',
            user_id=1118,
            username='Serhii',
            old_country='Великобритания',
            city='Одесса',
        )
    )


def downgrade() -> None:
    # Ручная правка данных: автоматический откат может перезаписать
    # реальное местоположение пользователя.
    pass
