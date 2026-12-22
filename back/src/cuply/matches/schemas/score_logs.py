import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class MatchScoreLogReadSchema(BaseModel):
    """Запись журнала изменений счёта/статуса матча."""
    id: int
    tournament_id: int
    stage_id: Optional[UUID] = None
    series_id: Optional[UUID] = None
    match_id: UUID

    user_id: Optional[int] = None
    user_role: Optional[str] = None
    username: Optional[str] = None
    user_full_name: Optional[str] = None
    action: str

    old_home_score: Optional[int] = None
    new_home_score: Optional[int] = None
    old_guest_score: Optional[int] = None
    new_guest_score: Optional[int] = None

    old_status: Optional[str] = None
    new_status: Optional[str] = None

    series_number: Optional[int] = None
    match_number: Optional[int] = None
    home_player_name: Optional[str] = None
    guest_player_name: Optional[str] = None

    created_at: Optional[datetime.datetime] = None

    model_config = ConfigDict(from_attributes=True)


class MatchScoreLogMatchOptionSchema(BaseModel):
    """Матч турнира для фильтра журнала."""
    id: UUID
    series_id: Optional[UUID] = None
    series_number: Optional[int] = None
    match_number: Optional[int] = None
    home_player_name: Optional[str] = None
    guest_player_name: Optional[str] = None
