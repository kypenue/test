""" Models for Telegram verification. """
import uuid

from sqlalchemy import (
    Column,
    Text,
    Integer,
    BigInteger,
    ForeignKey,
    DateTime,
    Boolean,
    UUID,
)
from sqlalchemy.orm import relationship

from backlib.databases import BaseOrmModel


class TelegramTokenVerifierModel(BaseOrmModel):
    """ Model for Telegram token verifier. """
    __tablename__ = "telegram_token_verifier"

    id = Column(
        Integer,
        primary_key=True,
    )

    token = Column(
        Text,
        nullable=True,
        unique=True,
        doc="Token",
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        doc="User ID",
    )
    user = relationship(
        "UserModel",
        backref="verifiers",
    )

    tg_login = Column(
        Text,
        nullable=True,
        doc="Telegram login",
    )

    expires_at = Column(
        DateTime(timezone=True),
        nullable=True,
        doc="Expiration time",
    )
    is_used = Column(
        Boolean,
        nullable=False,
        default=False,
        doc="Is token used?",
    )


class TelegramSupportSessionModel(BaseOrmModel):
    """ Model for storing state of the /support conversation inside a Telegram bot. """
    __tablename__ = "telegram_support_sessions"

    id = Column(
        UUID,
        primary_key=True,
        default=uuid.uuid4,
        doc="ID",
    )

    chat_id = Column(
        BigInteger,
        nullable=False,
        unique=True,
        doc="Telegram chat ID this conversation belongs to",
    )

    step = Column(
        Text,
        nullable=False,
        doc="Current step of the form: name / email / tg_login / message",
    )

    name = Column(
        Text,
        nullable=True,
        doc="Name entered by the user",
    )
    email = Column(
        Text,
        nullable=True,
        doc="Email entered by the user",
    )
    tg_login = Column(
        Text,
        nullable=True,
        doc="Telegram login entered by the user (optional, can differ from the account's own username)",
    )
    message = Column(
        Text,
        nullable=True,
        doc="Message entered by the user",
    )
