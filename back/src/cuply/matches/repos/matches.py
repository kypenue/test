from uuid import UUID

from sqlalchemy import select, asc, or_, func, text
from sqlalchemy.orm import joinedload, selectinload

from backlib.repos import BaseAsyncRepo, BaseSyncRepo
from cuply.accounts.models import AccountModel
from cuply.games.models import GameModel
from cuply.matches.models import MatchModel, MatchStatus
from cuply.teams.models import TeamModel
from cuply.tournaments.models import TournamentRegisteredUserModel


class SeriesMatchSyncRepo(BaseSyncRepo):
    model = MatchModel


class SeriesMatchAsyncRepo(BaseAsyncRepo):
    model = MatchModel

    async def lock_by_id(self, match_id: UUID) -> None:
        # Блокировка строки матча до конца транзакции: результаты и
        # начисление рейтинга по одному матчу обрабатываются строго
        # последовательно (двойной клик, два воркера крона).
        await self.session.execute(
            select(MatchModel.id)
            .where(MatchModel.id == match_id)
            .with_for_update()
        )

    async def _lock_series(self, series_id: UUID) -> None:
        # Номера матчей выдаются внутри серии; блокировка защищает от
        # одинаковых match_number при параллельном создании.
        await self.session.execute(
            text(
                "SELECT pg_advisory_xact_lock("
                "hashtext('match_number'), hashtext(CAST(:series_id AS text)))"
            ),
            {"series_id": str(series_id)},
        )

    async def _next_match_number(self, series_id: UUID) -> int:
        result = await self.session.execute(
            select(
                func.coalesce(func.max(MatchModel.match_number), 0) + 1
            ).where(MatchModel.series_id == series_id)
        )
        return int(result.scalar_one())

    async def _fill_numbers(self, rows: list[dict]) -> None:
        counters: dict[str, int] = {}
        for data in rows:
            if data.get("match_number") is not None:
                continue
            series_id = data.get("series_id")
            if series_id is None:
                continue
            key = str(series_id)
            if key not in counters:
                await self._lock_series(UUID(key))
                counters[key] = await self._next_match_number(
                    UUID(key)
                )
            data["match_number"] = counters[key]
            counters[key] += 1

    async def add_one(self, data: dict):
        await self._fill_numbers([data])
        return await super().add_one(data)

    async def add_bulk(self, list_data: list[dict]):
        await self._fill_numbers(list_data)
        return await super().add_bulk(list_data)

    async def find_matches_by_series(self, series_id: UUID) -> list[MatchModel]:
        query =  self.get_full_match_query(MatchModel.series_id == series_id).order_by(asc("match_number"))
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def find_waiting_matches(self) -> list[MatchModel]:
        query = self.get_full_match_query(
            or_(
                MatchModel.status == MatchStatus.WAITING_CONFIRMATION_FROM_GUEST_PLAYER,
                MatchModel.status == MatchStatus.WAITING_CONFIRMATION_FROM_HOME_PLAYER,
            ),
        )
        result = await self.session.execute(query)
        return list(result.scalars().all())

    def get_full_match_query(self, *filters):
        return select(MatchModel).filter(*filters).options(
            selectinload(MatchModel.result),
            joinedload(MatchModel.home_player_account).options(
                joinedload(AccountModel.user),
                joinedload(AccountModel.game).options(
                    joinedload(GameModel.image)
                ),
                joinedload(AccountModel.platform),
            ),
            joinedload(MatchModel.guest_player_account).options(
                joinedload(AccountModel.user),
                joinedload(AccountModel.game).options(
                    joinedload(GameModel.image)
                ),
                joinedload(AccountModel.platform),
            ),
            joinedload(MatchModel.home_participant).options(
                joinedload(TournamentRegisteredUserModel.account).options(
                    joinedload(AccountModel.user),
                    joinedload(AccountModel.platform),
                    joinedload(AccountModel.game).options(
                        joinedload(GameModel.image)
                    ),
                ),
                joinedload(TournamentRegisteredUserModel.team).options(
                    joinedload(TeamModel.game),
                    joinedload(TeamModel.image),
                    joinedload(TeamModel.creator),
                ),
                joinedload(TournamentRegisteredUserModel.tournament),
            ),
            joinedload(MatchModel.guest_participant).options(
                joinedload(TournamentRegisteredUserModel.account).options(
                    joinedload(AccountModel.user),
                    joinedload(AccountModel.platform),
                    joinedload(AccountModel.game).options(
                        joinedload(GameModel.image)
                    ),
                ),
                joinedload(TournamentRegisteredUserModel.team).options(
                    joinedload(TeamModel.game),
                    joinedload(TeamModel.image),
                    joinedload(TeamModel.creator),
                ),
                joinedload(TournamentRegisteredUserModel.tournament),
            ),
        )

    async def get_full_match(self, *filters):
        result = await self.session.execute(self.get_full_match_query(*filters))
        return result.scalar_one_or_none()

    async def get_full_matches(self, *filters):
        result = await self.session.execute(self.get_full_match_query(*filters))
        return result.scalars().all()
