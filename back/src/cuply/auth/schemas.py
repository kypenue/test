import datetime as dt
from typing import Optional

from fastapi_users import schemas
from pydantic import EmailStr, ConfigDict, BaseModel, Field, field_validator
from pydantic_core.core_schema import FieldValidationInfo

from cuply.addresses.constants import is_known_country
from cuply.auth.social_links import (
    ABOUT_MAX_LENGTH,
    normalize_about,
    normalize_social_links,
)
from cuply.auth.username import validate_username
from cuply.users.models import SystemRoleTypes


def _normalize_location_value(value: Optional[str]) -> Optional[str]:
    """Убрать лишние пробелы и превратить пустую строку в None."""
    if value is None:
        return None
    value = " ".join(value.split())
    return value or None


def _normalize_country(value: Optional[str]) -> Optional[str]:
    """Проверить страну по справочнику, чтобы не сохранить подпись поля."""
    value = _normalize_location_value(value)
    if value is None:
        return None
    if not is_known_country(value):
        raise ValueError("Неизвестная страна")
    return value


class UserPhotoSchema(BaseModel):
    """
    URL аватара для схем пользователя.

    None — фото нет (или файл утерян в бакете): клиент сразу рисует
    плейсхолдер. URL приходит готовым, чтобы фронт не собирал его сам
    и не выяснял наличие фото по 404.
    """
    photo_url: Optional[str] = None


class UserReadSchema(UserPhotoSchema, schemas.BaseUser[int]):
    """ Schema for getting full user information. """
    id: int
    name: str
    surname: str

    birth_date: dt.date

    # На чтение не валидируем email строго: в старых данных встречаются
    # адреса вроде test@test.test, из-за которых падал весь список
    # пользователей. Валидация остаётся при регистрации и смене email.
    email: str
    username: str

    country: Optional[str]
    city: Optional[str]

    about: Optional[str] = None
    social_links: Optional[list[str]] = None

    tg_login: Optional[str]

    role: Optional[int]

    is_active: bool = True
    is_superuser: bool = False
    is_verified: bool = False

    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class UserWithRolesReadSchema(UserReadSchema):
    system_roles: list[SystemRoleTypes] = Field(default=None, validate_default=True)

    @field_validator("system_roles", mode="before")
    def generate_system_roles(cls, value, info: FieldValidationInfo):
        return info.context.get("system_roles")


class UserShortReadSchema(UserPhotoSchema, BaseModel):
    """ Schema for getting shortened user information. """
    id: int
    name: str
    surname: str
    username: str
    birth_date: dt.date
    # Нужны карточкам матчей для мини-иконок соцсетей.
    social_links: Optional[list[str]] = None

    model_config = ConfigDict(from_attributes=True)


class UserPublicProfileReadSchema(UserShortReadSchema):
    """Публичная часть профиля.

    Отдаётся вместо полной схемы, когда у зрителя нет доступа к контактам
    (не подтверждён email или не привязан Telegram), но информация о себе
    и ссылки на соцсети должны быть видны всем.
    """
    about: Optional[str] = None


class UserWithTgReadSchema(UserPhotoSchema, BaseModel):
    """ Schema for getting shortened user information. """
    id: int
    name: str
    surname: str
    username: str
    tg_login: Optional[str]
    social_links: Optional[list[str]] = None

    model_config = ConfigDict(from_attributes=True)


class UserShortReadWithAddressesSchema(UserShortReadSchema):
    """ Schema for getting shortened user information with addresses. """
    city: Optional[str]
    country: Optional[str]
    tg_login: Optional[str]

    model_config = ConfigDict(from_attributes=True)


class UserCreateSchema(schemas.BaseUserCreate):
    """ Schema for user registration. """
    name: str
    surname: str
    birth_date: dt.date
    email: EmailStr
    username: str
    country: Optional[str] = None
    city: Optional[str] = None
    password: str

    @field_validator("country")
    def validate_country(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_country(value)

    @field_validator("city")
    def validate_city(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_location_value(value)

    @field_validator("username")
    def validate_nickname(cls, value: str) -> str:
        return validate_username(value)


class UserUpdateSchema(BaseModel):
    """ Schema for updating user information. """
    name: Optional[str] = None
    surname: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    username: Optional[str] = None
    about: Optional[str] = Field(default=None, max_length=ABOUT_MAX_LENGTH)
    social_links: Optional[list[str]] = None

    @field_validator("country")
    def validate_country(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_country(value)

    @field_validator("city")
    def validate_city(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_location_value(value)

    @field_validator("username")
    def validate_nickname(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return validate_username(value)

    @field_validator("about")
    def validate_about(cls, value: Optional[str]) -> Optional[str]:
        return normalize_about(value)

    @field_validator("social_links")
    def validate_social_links(
        cls, value: Optional[list[str]]
    ) -> Optional[list[str]]:
        if value is None:
            return None
        return normalize_social_links(value)


class UserUpdateEmailSchema(BaseModel):
    """ Schema for updating user email. """
    email: EmailStr


class UserUpdatePasswordSchema(BaseModel):
    """ Schema for updating user password. """
    old_password: str
    new_password: str
