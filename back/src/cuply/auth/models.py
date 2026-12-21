from enum import IntEnum

from fastapi_users_db_sqlalchemy import SQLAlchemyBaseUserTable
from sqlalchemy import (
    Column,
    Enum,
    Boolean,
    BigInteger,
    String,
    Text,
    DateTime,
    Date, Integer,
    Index,
    ForeignKey,
    JSON,
    func,
)
from sqlalchemy.orm import relationship

from backlib.databases import BaseOrmModel


class UserRoles(IntEnum):
    """ Enumeration of all users roles. """
    PLAYER = 1
    ORGANIZER = 2
    ADMIN = 3


class EmailActionTokenModel(BaseOrmModel):
    """Одноразовый токен из email-ссылки (хранится только SHA-256 хеш)."""
    __tablename__ = "email_action_tokens"

    id = Column(Integer, primary_key=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    action = Column(String(32), nullable=False, index=True)
    token_hash = Column(String(64), nullable=False, unique=True, index=True)
    new_email = Column(Text, nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used_at = Column(DateTime(timezone=True), nullable=True)


class UserModel(SQLAlchemyBaseUserTable[int], BaseOrmModel):
    """ Model representing user in the system. """
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    name = Column(Text, nullable=False, doc="User Name")
    surname = Column(Text, nullable=False, doc="User Surname")

    birth_date = Column(Date, nullable=False, doc="Birth Date")

    username = Column(Text, nullable=False, unique=True, doc="Username")
    # Когда пользователь последний раз менял никнейм. Нужен, чтобы не давать
    # менять его чаще одного раза в 15 минут. NULL — ещё ни разу не менял.
    username_changed_at = Column(
        DateTime(timezone=True),
        nullable=True,
        doc="Last username change datetime",
    )
    email = Column(Text, nullable=False, index=True, unique=True, doc="Email")

    country = Column(Text, nullable=True, doc="Country")
    city = Column(Text, nullable=True, doc="City")

    about = Column(Text, nullable=True, doc="About the user, free-form text")
    social_links = Column(
        JSON,
        nullable=True,
        doc="Social links (ordered JSON list of URLs, up to 5)",
    )

    tg_login = Column(Text, nullable=True, unique=True, doc="Telegram Login")
    chat_id = Column(BigInteger, nullable=True, unique=True, doc="Telegram Chat ID")

    role = Column(Enum(UserRoles), default=UserRoles.PLAYER, nullable=False, doc="User Role")

    hashed_password: str = Column(String(length=1024), nullable=False, doc="Password Hash")

    is_active: bool = Column(Boolean, default=True, nullable=False, doc="Is User Active?")
    is_verified: bool = Column(Boolean, default=False, nullable=False, doc="Is User Verified?")
    is_superuser: bool = Column(Boolean, default=False, nullable=False, doc="Is Super User?")

    # LAN-гость: "одноразовый" профиль, созданный организатором прямо при ручной
    # регистрации на LAN-турнир, без реальной почты/пароля/логина на сайте.
    is_guest: bool = Column(Boolean, default=False, nullable=False, doc="Is LAN guest (one-off) profile?")
    guest_tournament_id = Column(
        Integer,
        ForeignKey("tournaments.id"),
        nullable=True,
        doc="Tournament this guest profile was created for (uniqueness scope for guest_name)",
    )

    system_roles = relationship(
        "SystemUserRoleModel",
        back_populates="user",
    )
    tournament_roles = relationship(
        "TournamentUserRoleModel",
        back_populates="user",
    )
    community_roles = relationship(
        "CommunityUserRoleModel",
        back_populates="user",
    )

    __table_args__ = (
        # Никнейм — это адрес профиля /{nickname}; Test и test должны
        # считаться одним никнеймом (миграция 0097 добавляет тот же индекс).
        Index(
            "uq_users_username_lower",
            func.lower(username),
            unique=True,
        ),
        # Имя LAN-гостя не может повторяться в рамках одного турнира.
        # Частичный индекс: обычных пользователей (guest_tournament_id IS NULL) не затрагивает.
        Index(
            "ix_users_unique_guest_name_per_tournament",
            "guest_tournament_id", "name",
            unique=True,
            postgresql_where=(guest_tournament_id.isnot(None)),
        ),
    )
