"""Unique nicknames and reserved words

Revision ID: 0097
Revises: 0096
Create Date: 2026-11-15 00:00:00.000000

Публичный профиль теперь открывается по адресу /{никнейм}, поэтому:

* никнеймы приводятся к безопасному для URL виду: латиница, цифры,
  нижнее подчёркивание и дефис, минимум 4 символа;
* повторы без учёта регистра получают числовой суффикс: nick, nick1, nick2;
* занятые служебные слова (The Big Username Blocklist и маршруты сайта)
  тоже получают суффикс, иначе профиль был бы недоступен по короткой ссылке;
* добавляется уникальный индекс по lower(username), чтобы Test и test
  больше не могли сосуществовать.

Прод-база и прод-контейнеры этой миграцией не затрагиваются: она
применяется только на тестовом контуре.
"""
import re
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from cuply.auth.username import RESERVED_USERNAMES, transliterate_cyrillic


# revision identifiers, used by Alembic.
revision: str = '0097'
down_revision: Union[str, None] = '0096'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

USERNAME_MIN_LENGTH = 4
INVALID_USERNAME_CHARS = re.compile(r"[^0-9A-Za-z_-]")


def _normalize(username: str) -> str:
    """Привести старый никнейм к допустимому виду.

    Кириллица переводится в латиницу, чтобы «Серёга» стал «Serega»,
    а не «______».
    """
    username = (username or "").strip()
    username = transliterate_cyrillic(username)
    username = INVALID_USERNAME_CHARS.sub("_", username)
    if len(username) < USERNAME_MIN_LENGTH:
        username = username.ljust(USERNAME_MIN_LENGTH, "_")
    return username


def _with_suffix(base: str, used: set[str]) -> str:
    """Добавить минимальный свободный числовой суффикс: nick -> nick1."""
    number = 1
    while True:
        candidate = f"{base}{number}"
        if candidate.lower() not in used:
            return candidate
        number += 1


def upgrade() -> None:
    connection = op.get_bind()

    rows = connection.execute(
        sa.text("SELECT id, username FROM users ORDER BY id")
    ).fetchall()

    used: set[str] = set()
    updates: list[tuple[int, str]] = []

    for row in rows:
        original = row.username or ""
        candidate = _normalize(original)

        if candidate.lower() in RESERVED_USERNAMES:
            candidate = _with_suffix(candidate, used)
        elif candidate.lower() in used:
            candidate = _with_suffix(candidate, used)

        used.add(candidate.lower())

        if candidate != original:
            updates.append((row.id, candidate))

    for user_id, username in updates:
        connection.execute(
            sa.text("UPDATE users SET username = :username WHERE id = :user_id"),
            {"username": username, "user_id": user_id},
        )

    op.create_index(
        'uq_users_username_lower',
        'users',
        [sa.text('lower(username)')],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index('uq_users_username_lower', table_name='users')
