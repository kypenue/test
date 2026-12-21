""" Schemas for accounts models. """
import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, field_validator

from cuply.auth.schemas import UserShortReadWithAddressesSchema, UserWithTgReadSchema, UserShortReadSchema
from cuply.games.schemas import GameShortReadSchema
from cuply.platforms.schemas import PlatformShortReadSchema


class AccountReadSchema(BaseModel):
    """ Read schema for AccountModel. """
    id: int
    game: GameShortReadSchema
    platform: PlatformShortReadSchema
    login: str
    user: UserShortReadWithAddressesSchema
    created_at: datetime.datetime
    updated_at: datetime.datetime
    rating: Optional[float]

    model_config = ConfigDict(from_attributes=True)


class AccountReadWithUserShortSchema(BaseModel):
    """ Read schema for AccountModel. """
    id: int
    game: GameShortReadSchema
    platform: PlatformShortReadSchema
    login: str
    user: UserShortReadSchema
    created_at: datetime.datetime
    updated_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class AccountWithTgReadSchema(BaseModel):
    """ Read schema for AccountModel with tg login. """
    id: int
    game: GameShortReadSchema
    platform: PlatformShortReadSchema
    login: str
    user: UserWithTgReadSchema
    created_at: datetime.datetime
    updated_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


ACCOUNT_LOGIN_MAX_LENGTH = 50


def validate_account_login(value: str) -> str:
    """ Normalize and validate a game account login (EA ID). """
    login = value.strip()
    if not login:
        raise ValueError("Введите никнейм")
    if "@" in login:
        raise ValueError("Недопустимый символ @")
    if len(login) > ACCOUNT_LOGIN_MAX_LENGTH:
        raise ValueError(
            f"Никнейм не должен быть длиннее {ACCOUNT_LOGIN_MAX_LENGTH} символов"
        )
    return login


class AccountCreateSchema(BaseModel):
    """ Create schema for AccountModel. """
    game_id: int
    platform_id: int
    login: str

    @field_validator("login")
    @classmethod
    def check_login(cls, value: str) -> str:
        return validate_account_login(value)


class AccountUpdateSchema(BaseModel):
    """ Update schema for AccountModel. """
    game_id: Optional[int] = None
    platform_id: Optional[int] = None
    login: Optional[str] = None

    @field_validator("login")
    @classmethod
    def check_login(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        return validate_account_login(value)


class AccountRatingReadSchema(BaseModel):
    """ Схема для отображения строки рейтинга аккаунта. """
    position: int
    rating: float
    login: str
    username: str
    photo_url: Optional[str] = None
    games_count: int
    game_name: Optional[str]

