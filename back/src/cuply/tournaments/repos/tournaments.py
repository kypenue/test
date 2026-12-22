""" Repositories for tournaments models. """
from datetime import datetime
from operator import and_
from typing import Optional

import sqlalchemy
from sqlalchemy import select, func, or_, text
from sqlalchemy.orm import selectinload, joinedload

from backlib.repos import BaseSyncRepo, BaseAsyncRepo
from cuply.accounts.models import AccountModel
from cuply.auth.models import UserModel
from cuply.communities.models import CommunityModel, CommunityUserRoleModel, CommunityRoleTypes
from cuply.games.models import GameModel
from cuply.stages.models import StageModel
from cuply.tournaments.models import TournamentModel, LifecycleTournamentStatus, TournamentUserRoleModel, \
    TournamentRoleTypes, TournamentRegisteredUserModel, TournamentPaymentType


class TournamentSyncRepo(BaseSyncRepo):
    """ Sync repository for TournamentModel. """
    model = TournamentModel


class TournamentAsyncRepo(BaseAsyncRepo):
    """ Async repository for TournamentModel. """
    model = TournamentModel

    def get_full_filter_by_query(self, **filter_by):
        """
        Тот же фильтр, но с EAGER loading нужных relationship,
        чтобы мы могли спокойно делать Pydantic-схемы.
        """
        base_query = self.get_filter_by_query(**filter_by)
        return base_query.options(
            # Пример: подгружаем stages, creator, game, cover_image, header_image и т.д.
            selectinload(TournamentModel.stages).options(
                joinedload(StageModel.se_stage),
                joinedload(StageModel.de_stage),
                joinedload(StageModel.swiss_stage),
                joinedload(StageModel.league_stage),
                joinedload(StageModel.wildcard_stage),
            ),
            selectinload(TournamentModel.platforms),
            joinedload(TournamentModel.game).options(
                joinedload(GameModel.image),
                joinedload(GameModel.cover_image)
            ),
            joinedload(TournamentModel.creator),
            joinedload(TournamentModel.cover_image),
            joinedload(TournamentModel.header_image),
            joinedload(TournamentModel.community).options(
                joinedload(CommunityModel.avatar),
                joinedload(CommunityModel.header),
                selectinload(CommunityModel.games).options(
                    joinedload(GameModel.image),
                    joinedload(GameModel.cover_image),
                ),
                selectinload(CommunityModel.roles),
                joinedload(CommunityModel.creator),
            ),
            selectinload(TournamentModel.roles),
        )

    async def find_all(self, **filter_by):
        """
        Старый метод, который продолжит работать как раньше,
        но теперь и 'id__in=[...], any_field__in=[...]' тоже поддерживается.
        """
        stmt = self.get_filter_by_query(**filter_by)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def find_full_all(self, **filter_by):
        """
        Аналог find_all, но с полной подзагрузкой (чтобы не было MissingGreenlet).
        """
        stmt = self.get_full_filter_by_query(**filter_by)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    def get_tournament_query(self, *filters):
        """
        Старые методы тоже пусть остаются, чтобы ничего не ломать.
        """
        return select(TournamentModel).filter(*filters)

    async def get_tournament(self, *filters):
        result = await self.session.execute(self.get_tournament_query(*filters))
        return result.scalar_one_or_none()

    async def get_tournaments(self, *filters):
        result = await self.session.execute(self.get_tournament_query(*filters))
        return result.scalars().all()

    def get_full_tournament_query(self, *filters):
        """
        Старый вариант 'full' — пусть остаётся, чтобы не ломать код,
        который уже его использует.
        """
        return (
            select(TournamentModel)
            .filter(*filters)
            .options(
                selectinload(TournamentModel.stages).options(
                    joinedload(StageModel.se_stage),
                    joinedload(StageModel.de_stage),
                    joinedload(StageModel.swiss_stage),
                    joinedload(StageModel.league_stage),
                    joinedload(StageModel.wildcard_stage),
                ),
                selectinload(TournamentModel.platforms),
                joinedload(TournamentModel.game).options(
                    joinedload(GameModel.image),
                    joinedload(GameModel.cover_image),
                ),
                joinedload(TournamentModel.creator),
                joinedload(TournamentModel.cover_image),
                joinedload(TournamentModel.header_image),
                joinedload(TournamentModel.community).options(
                    # Карточка турнира отдаёт аватар пространства, поэтому
                    # его тоже грузим заранее: иначе Pydantic обращается к
                    # relationship вне async-сессии (MissingGreenlet → 500).
                    joinedload(CommunityModel.avatar),
                    joinedload(CommunityModel.header),
                    selectinload(CommunityModel.games).options(
                        joinedload(GameModel.image),
                        joinedload(GameModel.cover_image),
                    ),
                    selectinload(CommunityModel.roles),
                    joinedload(CommunityModel.creator),
                ),
                selectinload(TournamentModel.roles),
            )
        )

    async def get_full_tournament(self, *filters):
        """
        Старый метод 'get_full_tournament'.
        """
        result = await self.session.execute(self.get_full_tournament_query(*filters))
        return result.scalar_one_or_none()

    async def get_full_tournaments(self, *filters):
        """
        Старый метод 'get_full_tournaments'.
        """
        result = await self.session.execute(self.get_full_tournament_query(*filters))
        return result.scalars().all()

    async def detach_from_community(self, community_id) -> None:
        """Отвязать турниры от пространства, не удаляя сами турниры."""
        await self.session.execute(
            sqlalchemy.update(TournamentModel)
            .where(TournamentModel.community_id == community_id)
            .values(community_id=None, is_primary=False)
        )

    def get_my_tournaments_query(self, *filters, user: Optional[UserModel]):
        if not user:
            return self.get_full_tournament_query(*filters).filter(sqlalchemy.false())
        return (
            self.get_full_tournament_query(*filters)
            .join(TournamentRegisteredUserModel, TournamentModel.registrations, isouter=True)
            .join(AccountModel, TournamentRegisteredUserModel.account, isouter=True)
            .join(TournamentUserRoleModel, TournamentModel.roles, isouter=True)
            .join(CommunityModel, TournamentModel.community, isouter=True)
            .join(CommunityUserRoleModel, CommunityModel.roles, isouter=True)
            .filter(
                or_(
                    and_(
                        TournamentUserRoleModel.user_id == user.id,
                        TournamentUserRoleModel.role_type.in_([
                            TournamentRoleTypes.MODERATOR,
                            TournamentRoleTypes.ORGANIZER
                        ]),
                    ),
                    and_(
                        CommunityUserRoleModel.user_id == user.id,
                        CommunityUserRoleModel.role_type.in_([
                            CommunityRoleTypes.MODERATOR,
                            CommunityRoleTypes.ORGANIZER,
                        ])
                    ),
                    AccountModel.user_id == user.id,
                ),
            )
        )

    def get_can_manage_query(self, *filters, user: Optional[UserModel]):
        if not user:
            return self.get_full_tournament_query(*filters).filter(sqlalchemy.false())
        return (
            self.get_full_tournament_query(*filters)
            .join(TournamentRegisteredUserModel, TournamentModel.registrations, isouter=True)
            .join(AccountModel, TournamentRegisteredUserModel.account, isouter=True)
            .join(TournamentUserRoleModel, TournamentModel.roles, isouter=True)
            .join(CommunityModel, TournamentModel.community, isouter=True)
            .join(CommunityUserRoleModel, CommunityModel.roles, isouter=True)
            .filter(
                or_(
                    and_(
                        TournamentUserRoleModel.user_id == user.id,
                        TournamentUserRoleModel.role_type.in_([
                            TournamentRoleTypes.MODERATOR,
                            TournamentRoleTypes.ORGANIZER
                        ]),
                    ),
                    and_(
                        CommunityUserRoleModel.user_id == user.id,
                        CommunityUserRoleModel.role_type.in_([
                            CommunityRoleTypes.MODERATOR,
                            CommunityRoleTypes.ORGANIZER,
                        ])
                    ),
                ),
            )
        )

    def get_recommended_tournaments_query(self, *filters):
        return (
            self.get_full_tournament_query(*filters)
            .filter(
                and_(
                    TournamentModel.payment_type.in_([
                        TournamentPaymentType.PAYED,
                        TournamentPaymentType.PAYED_COMMUNITY,
                    ]),
                    TournamentModel.lifecycle_status.notin_([
                        LifecycleTournamentStatus.TOURNAMENT_ENDED,
                        LifecycleTournamentStatus.TOURNAMENT_ARCHIVED,
                    ]),
                ),
            ).order_by(
                TournamentModel.is_primary, TournamentModel.created_at,
            )
        )

    def get_featured_tournaments_query(self, *filters):
        """Турниры для блока "Актуальные турниры" на главной: активные (не
        завершённые и не архивные), с приоритетом платных/рейтинговых —
        пользовательские (FREE) идут следом, только если рейтинговых не хватает
        на лимит (ограничение по количеству накладывается пагинатором сверху)."""
        is_paid = TournamentModel.payment_type.in_([
            TournamentPaymentType.PAYED,
            TournamentPaymentType.PAYED_COMMUNITY,
        ])
        return (
            self.get_full_tournament_query(*filters)
            .filter(
                TournamentModel.lifecycle_status.notin_([
                    LifecycleTournamentStatus.TOURNAMENT_ENDED,
                    LifecycleTournamentStatus.TOURNAMENT_ARCHIVED,
                ]),
            )
            .order_by(
                sqlalchemy.case((is_paid, 0), else_=1),
                TournamentModel.is_primary,
                TournamentModel.created_at,
            )
        )

    async def find_all_in_ids(self, ids: list[int]):
        """
        Новый удобный метод, где сразу подгружаем все связи.
        Если ids пустой — вернём [].
        """
        if not ids:
            return []

        stmt = self.get_full_tournament_query(TournamentModel.id.in_(ids))
        res = await self.session.execute(stmt)
        return res.scalars().unique().all()

    async def count_unfinished_by_community(self, community_id) -> int:
        stmt = select(func.count(TournamentModel.id)).where(
            TournamentModel.community_id == community_id,
            TournamentModel.lifecycle_status.notin_(
                [LifecycleTournamentStatus.TOURNAMENT_ENDED, LifecycleTournamentStatus.TOURNAMENT_ARCHIVED]
            )
        )
        result = await self.session.execute(stmt)
        return result.scalar() or 0

    async def count_unfinished_by_creator(self, creator_id, payment_type: TournamentPaymentType = None) -> int:
        if payment_type:
            stmt = select(func.count(TournamentModel.id)).where(
                TournamentModel.creator_id == creator_id,
                TournamentModel.payment_type == payment_type,
                TournamentModel.lifecycle_status.notin_(
                    [LifecycleTournamentStatus.TOURNAMENT_ENDED, LifecycleTournamentStatus.TOURNAMENT_ARCHIVED]
                )
            )
        else:
            stmt = select(func.count(TournamentModel.id)).where(
                TournamentModel.creator_id == creator_id,
                TournamentModel.lifecycle_status.notin_(
                    [LifecycleTournamentStatus.TOURNAMENT_ENDED, LifecycleTournamentStatus.TOURNAMENT_ARCHIVED]
                )
            )
        result = await self.session.execute(stmt)
        return result.scalar() or 0



    async def delete_tournament(self, tournament_id: int) -> None:
        """Hard-delete a tournament and every row that references it.

        PostgreSQL FKs in this schema do not use ON DELETE CASCADE, so rows
        must be removed in dependency order inside the caller's transaction.
        """
        de_stage_ids = (
            "SELECT id FROM double_elimination_stages WHERE stage_id IN "
            "(SELECT id FROM tournament_stages WHERE tournament_id = :tournament_id)"
        )
        se_stage_ids = (
            "SELECT id FROM single_elimination_stages WHERE stage_id IN "
            "(SELECT id FROM tournament_stages WHERE tournament_id = :tournament_id)"
        )
        swiss_stage_ids = (
            "SELECT id FROM swiss_stages WHERE stage_id IN "
            "(SELECT id FROM tournament_stages WHERE tournament_id = :tournament_id)"
        )
        wildcard_stage_ids = (
            "SELECT id FROM wildcard_stages WHERE stage_id IN "
            "(SELECT id FROM tournament_stages WHERE tournament_id = :tournament_id)"
        )
        de_round_ids = f"SELECT id FROM de_rounds WHERE de_stage_id IN ({de_stage_ids})"
        se_round_ids = f"SELECT id FROM se_rounds WHERE se_stage_id IN ({se_stage_ids})"
        swiss_round_ids = f"SELECT id FROM swiss_rounds WHERE swiss_stage_id IN ({swiss_stage_ids})"
        wildcard_round_ids = (
            f"SELECT id FROM wildcard_rounds WHERE wildcard_stage_id IN ({wildcard_stage_ids})"
        )
        series_ids = "SELECT id FROM series WHERE tournament_id = :tournament_id"
        match_ids = "SELECT id FROM series_matches WHERE tournament_id = :tournament_id"
        participant_ids = (
            "SELECT id FROM tournament_registered_users WHERE tournament_id = :tournament_id"
        )
        team_ids = "SELECT id FROM teams WHERE tournament_id = :tournament_id"
        group_ids = f"SELECT id FROM swiss_series_groups WHERE round_id IN ({swiss_round_ids})"

        # Self-referencing "next match" columns must be cleared before delete,
        # otherwise NO ACTION FKs may fire while rows are still pointing at
        # each other.
        statements = [
            "UPDATE tournament_de_series SET next_winner_id = NULL, next_loser_id = NULL "
            f"WHERE series_id IN ({series_ids}) OR round_id IN ({de_round_ids})",
            f"UPDATE se_series SET next_winner_id = NULL "
            f"WHERE series_id IN ({series_ids}) OR round_id IN ({se_round_ids})",
            "DELETE FROM websocket_team_messages WHERE tournament_id = :tournament_id",
            f"DELETE FROM auction_bets WHERE team_id IN ({team_ids}) "
            f"OR participant_id IN ({participant_ids})",
            f"DELETE FROM forecast_competition_bets WHERE series_id IN ({series_ids})",
            "DELETE FROM match_complaints WHERE tournament_id = :tournament_id "
            f"OR series_id IN ({series_ids}) OR match_id IN ({match_ids})",
            "DELETE FROM match_score_logs WHERE tournament_id = :tournament_id "
            f"OR match_id IN ({match_ids})",
            f"DELETE FROM match_results WHERE match_id IN ({match_ids})",
            f"DELETE FROM series_feedbacks WHERE series_id IN ({series_ids})",
            f"DELETE FROM tournament_de_series WHERE series_id IN ({series_ids}) "
            f"OR round_id IN ({de_round_ids})",
            f"DELETE FROM se_series WHERE series_id IN ({series_ids}) "
            f"OR round_id IN ({se_round_ids})",
            f"DELETE FROM swiss_series WHERE series_id IN ({series_ids}) "
            f"OR swiss_series_group_id IN ({group_ids})",
            f"DELETE FROM wildcard_series WHERE series_id IN ({series_ids}) "
            f"OR wildcard_round_id IN ({wildcard_round_ids})",
            "DELETE FROM series_matches WHERE tournament_id = :tournament_id",
            "DELETE FROM series WHERE tournament_id = :tournament_id",
            "DELETE FROM stage_participants WHERE stage_id IN "
            "(SELECT id FROM tournament_stages WHERE tournament_id = :tournament_id)",
            f"DELETE FROM se_rounds WHERE se_stage_id IN ({se_stage_ids})",
            f"DELETE FROM de_rounds WHERE de_stage_id IN ({de_stage_ids})",
            f"DELETE FROM swiss_series_groups WHERE round_id IN ({swiss_round_ids})",
            f"DELETE FROM swiss_rounds WHERE swiss_stage_id IN ({swiss_stage_ids})",
            f"DELETE FROM wildcard_rounds WHERE wildcard_stage_id IN ({wildcard_stage_ids})",
            f"DELETE FROM single_elimination_stages WHERE id IN ({se_stage_ids})",
            f"DELETE FROM double_elimination_stages WHERE id IN ({de_stage_ids})",
            f"DELETE FROM swiss_stages WHERE id IN ({swiss_stage_ids})",
            f"DELETE FROM wildcard_stages WHERE id IN ({wildcard_stage_ids})",
            "DELETE FROM league_stages WHERE stage_id IN "
            "(SELECT id FROM tournament_stages WHERE tournament_id = :tournament_id)",
            "DELETE FROM tournament_stages WHERE tournament_id = :tournament_id",
            "DELETE FROM tournament_registered_users WHERE tournament_id = :tournament_id",
            "DELETE FROM tournament_user_roles WHERE tournament_id = :tournament_id",
            "DELETE FROM tournament_allowed_platforms WHERE tournament_id = :tournament_id",
            "DELETE FROM teams WHERE tournament_id = :tournament_id",
            "UPDATE users SET guest_tournament_id = NULL "
            "WHERE guest_tournament_id = :tournament_id",
            "DELETE FROM tournaments WHERE id = :tournament_id",
        ]

        for statement in statements:
            await self.session.execute(
                text(statement), {"tournament_id": tournament_id},
            )
