import uuid
from enum import IntEnum, StrEnum

from sqlalchemy import Column, UUID, ForeignKey, Integer, Enum, Text, Float, Boolean, UniqueConstraint, String, text
from sqlalchemy.orm import relationship

from backlib.databases import BaseOrmModel


class MatchStatus(IntEnum):
    INITIAL_ACTIVE = 1
    INITIAL_DISABLED = 2
    WAITING_CONFIRMATION_FROM_HOME_PLAYER = 3
    WAITING_CONFIRMATION_FROM_GUEST_PLAYER = 4
    CONTRADICTION_IN_RESULT = 5
    CONFIRMED = 6
    NOT_NECESSARY = 7
    CONFIRMED_BY_CRON = 8
    CONFIRMED_BY_ORGANIZER = 9
    ADVANTAGE = 10


class MatchModel(BaseOrmModel):
    __tablename__ = "series_matches"

    id = Column(
        UUID,
        default=uuid.uuid4,
        primary_key=True,
        doc="ID",
    )

    series_id = Column(
        UUID,
        ForeignKey("series.id"),
        nullable=True,
        doc="Series ID",
    )
    series = relationship(
        argument="SeriesModel",
        back_populates="matches",
        foreign_keys="MatchModel.series_id",
    )

    tournament_id = Column(
        Integer,
        ForeignKey("tournaments.id"),
        index=True,
        nullable=True,
        doc="Tournament ID",
    )

    stage_id = Column(
        UUID,
        ForeignKey("tournament_stages.id"),
        nullable=True,
        doc="Stage ID",
    )

    match_number = Column(
        Integer,
        nullable=False,
        doc="Match Number",
    )
    status = Column(
        Enum(MatchStatus),
        nullable=False,
        doc="Status",
    )

    home_player_id = Column(
        Integer,
        ForeignKey("gamers.id"),
        nullable=True,
        doc="Home Player ID",
    )
    home_player_account = relationship(
        argument="AccountModel",
        backref="home_matches",
        foreign_keys="MatchModel.home_player_id",
    )

    home_participant_id = Column(
        Integer,
        ForeignKey("tournament_registered_users.id"),
        nullable=True,
    )
    home_participant = relationship(
        argument="TournamentRegisteredUserModel",
        backref="home_participant_matches",
        foreign_keys="MatchModel.home_participant_id",
    )

    guest_player_id = Column(
        Integer,
        ForeignKey("gamers.id"),
        nullable=True,
        doc="Guest Player ID",
    )
    guest_player_account = relationship(
        argument="AccountModel",
        backref="guest_matches",
        foreign_keys="MatchModel.guest_player_id",
    )

    guest_participant_id = Column(
        Integer,
        ForeignKey("tournament_registered_users.id"),
        nullable=True,
    )
    guest_participant = relationship(
        argument="TournamentRegisteredUserModel",
        backref="guest_participant_matches",
        foreign_keys="MatchModel.guest_participant_id",
    )

    result = relationship(
        "MatchResultModel",
        back_populates="match",
        uselist=False,
    )


class MatchResultModel(BaseOrmModel):
    __tablename__ = "match_results"

    id = Column(
        UUID,
        default=uuid.uuid4,
        primary_key=True,
        doc="ID",
    )

    match_id = Column(
        UUID,
        ForeignKey("series_matches.id"),
        nullable=False,
        doc="Match ID",
    )
    match = relationship(
        "MatchModel",
        back_populates="result",
    )

    player_id = Column(
        Integer,
        ForeignKey("users.id"),
        index=True,
        nullable=False,
        doc="Player ID",
    )
    player = relationship(
        "UserModel",
        backref="match_results",
        lazy="joined",
    )

    home_score = Column(
        Integer,
        nullable=False,
        doc="Home Score",
    )
    guest_score = Column(
        Integer,
        nullable=False,
        doc="Guest Score",
    )
    video_link = Column(
        Text,
        nullable=True,
        doc="Video Link",
    )


class MatchRatingChangeModel(BaseOrmModel):
    """Применённое к рейтингу изменение по матчу (журнал для отката)."""
    __tablename__ = "match_rating_changes"
    __table_args__ = (
        UniqueConstraint(
            "match_id",
            "account_id",
            name="uq_match_rating_changes_match_account",
        ),
    )

    id = Column(Integer, primary_key=True)
    match_id = Column(
        UUID,
        ForeignKey("series_matches.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        doc="Match ID",
    )
    account_id = Column(
        Integer,
        ForeignKey("gamers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        doc="Game account ID",
    )
    old_rating = Column(
        Float,
        nullable=False,
        doc="Rating before the applied change",
    )
    new_rating = Column(
        Float,
        nullable=False,
        doc="Rating after the applied change",
    )
    home_score = Column(
        Integer,
        nullable=False,
        doc="Home score of the applied result",
    )
    guest_score = Column(
        Integer,
        nullable=False,
        doc="Guest score of the applied result",
    )
    is_legacy = Column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
        doc="Match was already confirmed before rating ledger appeared",
    )


class MatchScoreLogAction(StrEnum):
    """Действие, в результате которого изменился счёт или статус матча."""
    PLAYER_RESULT = "PLAYER_RESULT"
    PLAYER_CONFIRMATION = "PLAYER_CONFIRMATION"
    CONTRADICTION = "CONTRADICTION"
    ORGANIZER_CHANGE = "ORGANIZER_CHANGE"
    AUTO_CONFIRM = "AUTO_CONFIRM"
    TECHNICAL = "TECHNICAL"


class MatchScoreLogModel(BaseOrmModel):
    """Журнал изменений счёта и статуса матча (только добавление записей)."""
    __tablename__ = "match_score_logs"

    id = Column(Integer, primary_key=True)

    tournament_id = Column(
        Integer,
        ForeignKey("tournaments.id"),
        nullable=False,
        index=True,
        doc="Tournament ID",
    )
    stage_id = Column(
        UUID,
        ForeignKey("tournament_stages.id"),
        nullable=True,
        index=True,
        doc="Stage ID",
    )
    series_id = Column(
        UUID,
        ForeignKey("series.id"),
        nullable=True,
        index=True,
        doc="Series ID",
    )
    match_id = Column(
        UUID,
        ForeignKey("series_matches.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        doc="Match ID",
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True,
        index=True,
        doc="User ID (null for system actions)",
    )
    user_role = Column(
        String(32),
        nullable=True,
        doc="User role at the moment of action",
    )
    action = Column(
        String(32),
        nullable=False,
        doc="Action type",
    )

    old_home_score = Column(Integer, nullable=True, doc="Old home score")
    new_home_score = Column(Integer, nullable=True, doc="New home score")
    old_guest_score = Column(Integer, nullable=True, doc="Old guest score")
    new_guest_score = Column(Integer, nullable=True, doc="New guest score")

    old_status = Column(String(32), nullable=True, doc="Old match status")
    new_status = Column(String(32), nullable=True, doc="New match status")


class MatchComplaintStatus(IntEnum):
    OPEN = 1
    IN_PROGRESS = 2
    REJECTED = 3
    CLOSED = 4


class MatchComplaintCreation(IntEnum):
    PLAYER_MANUAL = 1
    AUTO = 2


class MatchComplaintModel(BaseOrmModel):
    __tablename__ = "match_complaints"

    id = Column(
        UUID,
        default=uuid.uuid4,
        primary_key=True,
        doc="ID",
    )

    tournament_id = Column(
        Integer,
        ForeignKey("tournaments.id"),
        index=True,
        nullable=False,
        doc="Tournament ID",
    )
    tournament = relationship(
        "TournamentModel",
        backref="tournament_complaints",
    )

    match_id = Column(
        UUID,
        ForeignKey("series_matches.id"),
        index=True,
        nullable=False,
        doc="Match ID",
    )
    match = relationship(
        "MatchModel",
        backref="match_complaints",
    )

    series_id = Column(
        UUID,
        ForeignKey("series.id"),
        index=True,
        nullable=True,
        doc="Series ID",
    )
    series = relationship(
        argument="SeriesModel",
        backref="series_complaints",
        foreign_keys="MatchComplaintModel.series_id",
    )

    author_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        doc="Author ID",
    )
    author = relationship(
        argument="UserModel",
        backref="user_match_complaints",
        lazy="joined",
    )

    comment = Column(
        Text,
        nullable=False,
        doc="Comment",
    )
    resolution_text = Column(
        Text,
        nullable=True,
        doc="Resolution text",
    )

    status = Column(
        Enum(MatchComplaintStatus),
        nullable=False,
        doc="Status",
    )
    creation_way = Column(
        Enum(MatchComplaintCreation),
        nullable=False,
        doc="Creation Way",
    )
