"""Move Telegram logins into users.social_links

Revision ID: 0100
Revises: 0099
Create Date: 2026-12-22 00:00:00.000000

Telegram больше не отдельное поле в редактировании профиля, а обычная
ссылка в списке ссылок. Для всех пользователей с подтверждённым tg_login
добавляем https://t.me/<login> в начало social_links, если ссылки на
Telegram там ещё нет. Само поле tg_login не трогаем: оно нужно боту и
уведомлениям.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0100'
down_revision: Union[str, None] = '0099'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE users
        SET social_links = (
            SELECT json_agg(items.link ORDER BY items.ord)
            FROM (
                SELECT
                    0 AS ord,
                    'https://t.me/' || ltrim(btrim(tg_login), '@') AS link
                UNION ALL
                SELECT
                    elem.ordinality::integer AS ord,
                    elem.value AS link
                FROM json_array_elements_text(
                    COALESCE(social_links, '[]'::json)
                ) WITH ORDINALITY AS elem(value, ordinality)
            ) AS items
            WHERE items.link IS NOT NULL
              AND btrim(items.link) <> ''
        )
        WHERE tg_login IS NOT NULL
          AND btrim(tg_login) <> ''
          AND NOT EXISTS (
              SELECT 1
              FROM json_array_elements_text(
                  COALESCE(social_links, '[]'::json)
              ) AS existing(url)
              WHERE lower(existing.url) LIKE '%://t.me/%'
                 OR lower(existing.url) LIKE '%://telegram.me/%'
                 OR lower(existing.url) LIKE 't.me/%'
          )
        """
    )


def downgrade() -> None:
    # Данные не откатываем: в social_links могли появиться и
    # пользовательские ссылки на Telegram, которые нельзя отличить от
    # перенесённых из tg_login.
    pass
