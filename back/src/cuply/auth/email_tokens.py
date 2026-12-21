"""Одноразовые токены для ссылок в письмах.

В ссылку попадает криптостойкая случайная строка (32 байта в base64url),
а в БД хранится только её SHA-256 хеш. Токен привязан к пользователю и
типу действия, имеет срок жизни и гасится после использования.
"""
import datetime as dt
import hashlib
import math
import secrets

from sqlalchemy import func, select

from cuply.auth.models import EmailActionTokenModel, UserModel
from cuply.cuply_unit_of_work import AsyncUnitOfWork


class EmailAction:
    VERIFY = "email_verify"
    PASSWORD_RESET = "password_reset"
    EMAIL_CHANGE = "email_change"


TOKEN_TTL_SECONDS = 3600
RESEND_COOLDOWN_SECONDS = 60
TOKEN_BYTES = 32


def as_utc(value: dt.datetime | None) -> dt.datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=dt.timezone.utc)
    return value.astimezone(dt.timezone.utc)


def issue_token() -> str:
    return secrets.token_urlsafe(TOKEN_BYTES)


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def looks_like_legacy_jwt(token: str) -> bool:
    return token.count(".") == 2


async def find_user_by_email(
    uow: AsyncUnitOfWork,
    email: str,
) -> UserModel | None:
    result = await uow.session.execute(
        select(UserModel).where(
            func.lower(UserModel.email) == email.strip().lower(),
        )
    )
    return result.unique().scalar_one_or_none()


async def get_cooldown_remaining(
    uow: AsyncUnitOfWork,
    user_id: int,
    action: str,
) -> int:
    latest = await uow.email_action_token_repo.find_latest_for_user_action(
        user_id,
        action,
    )
    if latest is None:
        return 0
    created_at = as_utc(latest.created_at)
    if created_at is None:
        return 0
    elapsed = (dt.datetime.now(dt.timezone.utc) - created_at).total_seconds()
    if elapsed >= RESEND_COOLDOWN_SECONDS:
        return 0
    return max(1, math.ceil(RESEND_COOLDOWN_SECONDS - elapsed))


async def create_email_token(
    uow: AsyncUnitOfWork,
    user_id: int,
    action: str,
    *,
    new_email: str | None = None,
    ttl_seconds: int = TOKEN_TTL_SECONDS,
) -> str:
    now = dt.datetime.now(dt.timezone.utc)
    await uow.email_action_token_repo.invalidate_unused(
        user_id,
        action,
        now,
    )
    raw_token = issue_token()
    await uow.email_action_token_repo.add_one({
        "user_id": user_id,
        "action": action,
        "token_hash": hash_token(raw_token),
        "new_email": new_email,
        "expires_at": now + dt.timedelta(seconds=ttl_seconds),
        "created_at": now,
        "updated_at": now,
    })
    return raw_token


async def get_valid_email_token(
    uow: AsyncUnitOfWork,
    raw_token: str,
    allowed_actions: set[str],
) -> EmailActionTokenModel | None:
    row = await uow.email_action_token_repo.find_by_hash(
        hash_token(raw_token),
    )
    if row is None or row.action not in allowed_actions:
        return None
    if row.used_at is not None:
        return None
    expires_at = as_utc(row.expires_at)
    if expires_at is None or expires_at <= dt.datetime.now(dt.timezone.utc):
        return None
    return row


async def mark_token_used(
    uow: AsyncUnitOfWork,
    token: EmailActionTokenModel,
) -> None:
    now = dt.datetime.now(dt.timezone.utc)
    await uow.email_action_token_repo.edit_one(
        token.id,
        {"used_at": now},
    )
