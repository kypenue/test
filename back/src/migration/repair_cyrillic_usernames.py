"""Починка никнеймов, которые миграция 0097 превратила в подчёркивания.

До этой правки 0097 заменяла кириллицу на «_», поэтому ники вроде
«Серёга» становились «______». Оригинальные значения сохранились только
в бэкапе, снятом перед миграцией.

Скрипт читает оригинальные ники из временной БД с этим бэкапом
(--pre-db), заново нормализует их уже с транслитерацией и обновляет
только те пользователи, чей текущий ник равен старой «подчёркнутой»
версии. Ники, изменённые после миграции, не трогаются.

Запуск внутри контейнера приложения:
    python migration/repair_cyrillic_usernames.py --pre-db cuply_pre0097
    python migration/repair_cyrillic_usernames.py --pre-db cuply_pre0097 --apply
"""
import argparse
import os
import re

import psycopg2

from cuply.auth.username import RESERVED_USERNAMES, transliterate_cyrillic


USERNAME_MIN_LENGTH = 4
INVALID_USERNAME_CHARS = re.compile(r"[^0-9A-Za-z_-]")


def old_normalize(username: str) -> str:
    """Как нормализовала 0097 до правки: кириллица -> «_»."""
    username = (username or "").strip()
    username = INVALID_USERNAME_CHARS.sub("_", username)
    if len(username) < USERNAME_MIN_LENGTH:
        username = username.ljust(USERNAME_MIN_LENGTH, "_")
    return username


def new_normalize(username: str) -> str:
    """Как 0097 должна была нормализовать: кириллица -> транслит."""
    username = (username or "").strip()
    username = transliterate_cyrillic(username)
    username = INVALID_USERNAME_CHARS.sub("_", username)
    if len(username) < USERNAME_MIN_LENGTH:
        username = username.ljust(USERNAME_MIN_LENGTH, "_")
    return username


def with_suffix(base: str, used: set[str]) -> str:
    number = 1
    while True:
        candidate = f"{base}{number}"
        if candidate.lower() not in used:
            return candidate
        number += 1


def connect(dbname: str):
    return psycopg2.connect(
        host=os.environ["POSTGRES_HOST"],
        port=int(os.environ["POSTGRES_PORT"]),
        user=os.environ["POSTGRES_USER"],
        password=os.environ["POSTGRES_PASSWORD"],
        dbname=dbname,
    )


def simulate_0097(originals: dict[int, str]) -> dict[int, str]:
    """Повторить старую 0097 целиком, вместе с суффиксами дублей.

    Это нужно, чтобы отличить «ник изменён вручную после миграции» от
    «ник получил суффикс 1/2/3 из-за совпадения».
    """
    used: set[str] = set()
    result: dict[int, str] = {}

    for user_id in sorted(originals):
        candidate = old_normalize(originals[user_id])
        if (
            candidate.lower() in RESERVED_USERNAMES
            or candidate.lower() in used
        ):
            candidate = with_suffix(candidate, used)
        used.add(candidate.lower())
        result[user_id] = candidate

    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--pre-db",
        required=True,
        help="Временная БД, восстановленная из бэкапа до миграции 0097",
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Записать изменения (без флага — только показать)",
    )
    args = parser.parse_args()

    with connect(args.pre_db) as pre_connection, pre_connection.cursor() as pre_cursor:
        pre_cursor.execute("SELECT id, username FROM users")
        originals = dict(pre_cursor.fetchall())

    with connect(os.environ["POSTGRES_DB"]) as connection, connection.cursor() as cursor:
        cursor.execute("SELECT id, username FROM users ORDER BY id")
        current = cursor.fetchall()

        old_final = simulate_0097(originals)
        fixed_ids: set[int] = set()
        used: set[str] = set()

        # Сначала резервируем ники, которые уже отличаются от результата
        # старой миграции: их меняли вручную после 0097.
        for user_id, username in current:
            if (
                user_id not in originals
                or username != old_final.get(user_id)
            ):
                fixed_ids.add(user_id)
                used.add(username.lower())

        updates: list[tuple[int, str, str]] = []
        for user_id, username in current:
            if user_id in fixed_ids:
                continue

            candidate = new_normalize(originals[user_id])
            if (
                candidate.lower() in RESERVED_USERNAMES
                or candidate.lower() in used
            ):
                candidate = with_suffix(candidate, used)
            used.add(candidate.lower())

            if candidate != username:
                updates.append((user_id, username, candidate))

        print(f"Пользователей всего: {len(current)}")
        print(f"Не трогаем (ник изменён после миграции): {len(fixed_ids)}")
        print(f"Будет обновлено: {len(updates)}")
        for user_id, old, new in updates:
            print(f"  {user_id}: {old} -> {new}")

        if not args.apply:
            print("Режим проверки. Для записи добавьте --apply")
            return

        for user_id, old, new in updates:
            cursor.execute(
                "UPDATE users SET username = %s WHERE id = %s AND username = %s",
                (new, user_id, old),
            )
        connection.commit()
        print(f"Обновлено: {len(updates)}")


if __name__ == "__main__":
    main()
