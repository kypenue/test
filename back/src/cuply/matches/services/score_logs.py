from typing import Optional
from uuid import UUID

from sqlalchemy import desc, func, select
from sqlalchemy.orm import joinedload

from backlib.pagination import calculate_total_pages
from backlib.repo_helpers import raise_not_found_if_none
from cuply.accounts.models import AccountModel
from cuply.auth.models import UserModel, UserRoles
from cuply.communities.models import CommunityRoleTypes
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.matches.models import (
    MatchModel,
    MatchScoreLogAction,
    MatchScoreLogModel,
)
from cuply.matches.schemas.score_logs import (
    MatchScoreLogMatchOptionSchema,
    MatchScoreLogReadSchema,
)
from cuply.series.models import SeriesModel
from cuply.tournaments.models import TournamentRoleTypes
from cuply.tournaments.services.permissions import TournamentPermissionService
from cuply.users.models import SystemRoleTypes


def _status_name(status) -> Optional[str]:
    if status is None:
        return None
    if hasattr(status, "name"):
        return status.name
    return str(status)


def _player_name(account: Optional[AccountModel]) -> Optional[str]:
    if account is None:
        return None
    if account.user is not None and account.user.username:
        return account.user.username
    return account.login


class MatchScoreLogService:
    """Журнал изменений счёта и статусов матчей."""

    def __init__(self):
        self.permission_service = TournamentPermissionService()

    async def resolve_actor_role(
        self,
        uow: AsyncUnitOfWork,
        user: Optional[UserModel],
        tournament_id: int,
    ) -> str:
        if user is None:
            return "SYSTEM"

        tournament = await uow.tournament_repo.find_one(id=tournament_id)
        if tournament is not None and tournament.creator_id == user.id:
            return "CREATOR"

        system_roles = await uow.system_role_repo.find_all(user_id=user.id)
        for role in system_roles:
            if role.role_type == SystemRoleTypes.ADMIN:
                return "ADMIN"

        tournament_roles = await uow.tournament_roles_repo.find_all(
            user_id=user.id,
            tournament_id=tournament_id,
        )
        for role in tournament_roles:
            if role.role_type == TournamentRoleTypes.ORGANIZER:
                return "ORGANIZER"
        for role in tournament_roles:
            if role.role_type == TournamentRoleTypes.MODERATOR:
                return "MODERATOR"

        if tournament is not None and tournament.community_id:
            community_roles = await uow.community_roles_repo.find_all(
                user_id=user.id,
                community_id=tournament.community_id,
            )
            for role in community_roles:
                if role.role_type == CommunityRoleTypes.ORGANIZER:
                    return "COMMUNITY_ORGANIZER"
            for role in community_roles:
                if role.role_type == CommunityRoleTypes.MODERATOR:
                    return "COMMUNITY_MODERATOR"

        if user.role == UserRoles.ADMIN:
            return "ADMIN"
        return "PLAYER"

    async def log_change(
        self,
        uow: AsyncUnitOfWork,
        *,
        tournament_id: int,
        stage_id: Optional[UUID],
        series_id: Optional[UUID],
        match_id: UUID,
        user: Optional[UserModel],
        action: MatchScoreLogAction | str,
        old_home_score: Optional[int] = None,
        old_guest_score: Optional[int] = None,
        new_home_score: Optional[int] = None,
        new_guest_score: Optional[int] = None,
        old_status=None,
        new_status=None,
        role: Optional[str] = None,
    ) -> None:
        """Добавляет запись в журнал в текущей транзакции (без commit)."""
        if role is None:
            role = await self.resolve_actor_role(uow, user, tournament_id)
        await uow.match_score_log_repo.add_one({
            "tournament_id": tournament_id,
            "stage_id": stage_id,
            "series_id": series_id,
            "match_id": match_id,
            "user_id": user.id if user is not None else None,
            "user_role": role,
            "action": action.value if hasattr(action, "value") else str(action),
            "old_home_score": old_home_score,
            "new_home_score": new_home_score,
            "old_guest_score": old_guest_score,
            "new_guest_score": new_guest_score,
            "old_status": _status_name(old_status),
            "new_status": _status_name(new_status),
        })

    async def _check_access(
        self,
        uow: AsyncUnitOfWork,
        tournament_id: int,
        user: UserModel,
    ):
        tournament = await uow.tournament_repo.find_one(id=tournament_id)
        raise_not_found_if_none(tournament, tournament_id)
        await self.permission_service.check_can_manage_tournament(
            uow,
            user,
            tournament=tournament,
        )
        return tournament

    async def get_logs_paginated(
        self,
        uow: AsyncUnitOfWork,
        tournament_id: int,
        user: UserModel,
        page: int = 1,
        per_page: int = 50,
        match_id: Optional[UUID] = None,
    ) -> dict:
        await self._check_access(uow, tournament_id, user)

        filters = [MatchScoreLogModel.tournament_id == tournament_id]
        if match_id is not None:
            filters.append(MatchScoreLogModel.match_id == match_id)

        total_count = (
            await uow.session.execute(
                select(func.count()).select_from(MatchScoreLogModel).where(*filters)
            )
        ).scalar_one()

        offset = max(page - 1, 0) * per_page
        rows = (
            await uow.session.execute(
                select(
                    MatchScoreLogModel,
                    UserModel.username,
                    UserModel.name,
                    UserModel.surname,
                    SeriesModel.number.label("series_number"),
                    MatchModel.match_number.label("match_number"),
                )
                .outerjoin(UserModel, UserModel.id == MatchScoreLogModel.user_id)
                .outerjoin(SeriesModel, SeriesModel.id == MatchScoreLogModel.series_id)
                .outerjoin(MatchModel, MatchModel.id == MatchScoreLogModel.match_id)
                .where(*filters)
                .order_by(
                    desc(MatchScoreLogModel.created_at),
                    desc(MatchScoreLogModel.id),
                )
                .limit(per_page)
                .offset(offset)
            )
        ).all()

        match_ids = {row[0].match_id for row in rows}
        match_players: dict[UUID, tuple[Optional[str], Optional[str]]] = {}
        if match_ids:
            matches = (
                await uow.session.execute(
                    select(MatchModel)
                    .where(MatchModel.id.in_(match_ids))
                    .options(
                        joinedload(MatchModel.home_player_account).joinedload(
                            AccountModel.user
                        ),
                        joinedload(MatchModel.guest_player_account).joinedload(
                            AccountModel.user
                        ),
                    )
                )
            ).unique().scalars().all()
            for match in matches:
                match_players[match.id] = (
                    _player_name(match.home_player_account),
                    _player_name(match.guest_player_account),
                )

        payload = []
        for log, username, first_name, surname, series_number, match_number in rows:
            home_name, guest_name = match_players.get(log.match_id, (None, None))
            full_name = " ".join(part for part in (first_name, surname) if part) or None
            payload.append(
                MatchScoreLogReadSchema(
                    id=log.id,
                    tournament_id=log.tournament_id,
                    stage_id=log.stage_id,
                    series_id=log.series_id,
                    match_id=log.match_id,
                    user_id=log.user_id,
                    user_role=log.user_role,
                    username=username,
                    user_full_name=full_name,
                    action=log.action,
                    old_home_score=log.old_home_score,
                    new_home_score=log.new_home_score,
                    old_guest_score=log.old_guest_score,
                    new_guest_score=log.new_guest_score,
                    old_status=log.old_status,
                    new_status=log.new_status,
                    series_number=series_number,
                    match_number=match_number,
                    home_player_name=home_name,
                    guest_player_name=guest_name,
                    created_at=log.created_at,
                )
            )

        return {
            "page": page,
            "per_page": per_page,
            "total_pages": calculate_total_pages(total_count, per_page),
            "total_count": total_count,
            "payload": payload,
        }

    async def get_match_options(
        self,
        uow: AsyncUnitOfWork,
        tournament_id: int,
        user: UserModel,
    ) -> list[MatchScoreLogMatchOptionSchema]:
        await self._check_access(uow, tournament_id, user)

        rows = (
            await uow.session.execute(
                select(MatchModel, SeriesModel.number.label("series_number"))
                .outerjoin(SeriesModel, SeriesModel.id == MatchModel.series_id)
                .where(MatchModel.tournament_id == tournament_id)
                .order_by(SeriesModel.number, MatchModel.match_number)
                .options(
                    joinedload(MatchModel.home_player_account).joinedload(
                        AccountModel.user
                    ),
                    joinedload(MatchModel.guest_player_account).joinedload(
                        AccountModel.user
                    ),
                )
            )
        ).unique().all()

        return [
            MatchScoreLogMatchOptionSchema(
                id=match.id,
                series_id=match.series_id,
                series_number=series_number,
                match_number=match.match_number,
                home_player_name=_player_name(match.home_player_account),
                guest_player_name=_player_name(match.guest_player_account),
            )
            for match, series_number in rows
        ]
