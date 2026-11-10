"""Clean placeholder locations saved by the old profile form

Revision ID: 0092
Revises: 0091
Create Date: 2026-11-10 00:00:00.000000

Старая форма профиля сохраняла подписи полей вместо выбранных значений:
у части пользователей в users.country лежит «Страна», а в users.city —
«Город». Такой страны нет в справочнике, поэтому флаг не строился, а в
списках участников вместо местоположения показывался текст «Город».

Сбрасываем только явно мусорные пары, чтобы пользователь мог заново
заполнить реальные страну и город. Пустые строки тоже приводим к NULL.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0092'
down_revision: Union[str, None] = '0091'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            UPDATE users
            SET country = NULL,
                city = NULL
            WHERE country = :country
              AND city = :city
            """
        ).bindparams(country='Страна', city='Город')
    )
    op.execute("UPDATE users SET country = NULL WHERE country = ''")
    op.execute("UPDATE users SET city = NULL WHERE city = ''")


def downgrade() -> None:
    # Исходные значения были ошибочными, восстанавливать их не нужно.
    pass
