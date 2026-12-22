from sqlalchemy import select, or_, and_, func, text
from sqlalchemy.orm import joinedload, selectinload

from backlib.repos import BaseSyncRepo, BaseAsyncRepo
from cuply.accounts.models import AccountModel
from cuply.games.models import GameModel
from cuply.matches.models import MatchModel
from cuply.series.models import SeriesModel, SeriesStatus
from cuply.teams.models import TeamModel
from cuply.tournaments.models import TournamentRegisteredUserModel


class SeriesModelSyncRepo(BaseSyncRepo):
    model = SeriesModel


class SeriesModelAsyncRepo(BaseAsyncRepo):
    model = SeriesModel

    async def lock_by_id(self, series_id) -> None:
        """Блокирует строку серии до конца транзакции."""
        await self.session.execute(
            select(SeriesModel.id)
            .where(SeriesModel.id == series_id)
            .with_for_update()
        )

    async def lock_stage(self, stage_id) -> None:
        """Сериализует продвижение по сетке одного этапа между воркерами."""
        await self.session.execute(
            text(
                "SELECT pg_advisory_xact_lock("
                "hashtext('stage_progression'), hashtext(CAST(:stage_id AS text)))"
            ),
            {"stage_id": str(stage_id)},
        )

    async def _lock_tournament(self, tournament_id: int) -> None:
        """
        Сериализует выдачу номеров серий внутри турнира.

        Номера выдаются как MAX(number) + 1 под транзакционной блокировкой,
        чтобы параллельные жеребьёвки не получили одинаковый номер.
        """
        await self.session.execute(
            text(
                "SELECT pg_advisory_xact_lock("
                "hashtext('series_public_number'), :tournament_id)"
            ),
            {"tournament_id": int(tournament_id)},
        )

    async def _next_number(self, tournament_id: int) -> int:
        result = await self.session.execute(
            select(func.coalesce(func.max(SeriesModel.number), 0) + 1).where(
                SeriesModel.tournament_id == tournament_id,
            )
        )
        return int(result.scalar_one())

    async def _fill_numbers(self, rows: list[dict]) -> None:
        counters: dict[int, int] = {}
        for data in rows:
            if data.get("number") is not None:
                continue
            tournament_id = data.get("tournament_id")
            if tournament_id is None:
                continue
            tournament_id = int(tournament_id)
            if tournament_id not in counters:
                await self._lock_tournament(tournament_id)
                counters[tournament_id] = await self._next_number(
                    tournament_id
                )
            data["number"] = counters[tournament_id]
            counters[tournament_id] += 1

    async def add_one(self, data: dict):
        await self._fill_numbers([data])
        return await super().add_one(data)

    async def add_bulk(self, list_data: list[dict]):
        await self._fill_numbers(list_data)
        return await super().add_bulk(list_data)

    def get_full_series_query(self, *filters):
        return select(SeriesModel).filter(*filters).options(
            selectinload(SeriesModel.matches).options(
                selectinload(MatchModel.result)
            ),
            joinedload(SeriesModel.gamer1).options(
                joinedload(AccountModel.user),
                joinedload(AccountModel.game).options(
                    joinedload(GameModel.image)
                ),
                joinedload(AccountModel.platform),
            ),
            joinedload(SeriesModel.gamer2).options(
                joinedload(AccountModel.user),
                joinedload(AccountModel.game).options(
                    joinedload(GameModel.image)
                ),
                joinedload(AccountModel.platform),
            ),
            joinedload(SeriesModel.tournament),
            joinedload(SeriesModel.stage),
            joinedload(SeriesModel.de_series),
            joinedload(SeriesModel.swiss_series),

            joinedload(SeriesModel.participant1).options(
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
            joinedload(SeriesModel.participant2).options(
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
            )
        )

    async def get_full_series(self, *filters):
        result = await self.session.execute(self.get_full_series_query(*filters))
        return result.scalar_one_or_none()

    async def get_all_full_series(self, *filters):
        result = await self.session.execute(self.get_full_series_query(*filters))
        return result.scalars().all()

    def get_all_full_series_query(self, *filters):
        return self.get_full_series_query(*filters).order_by(SeriesModel.updated_at.desc()).distinct()

    async def get_recent_played_series(self, limit: int = 5):
        """Возвращает последние N сыгранных серий across всех турниров, для блока
        "Последние матчи" на главной странице. Загружает только то, что нужно
        для лёгкой карточки: игроков, их команды (для логотипов), турнир и матчи
        с результатом (нужны, чтобы корректно посчитать счёт для серий из одной
        игры, см. getSeriesScore на фронте)."""
        query = (
            select(SeriesModel)
            .filter(SeriesModel.status == SeriesStatus.PLAYED)
            .options(
                joinedload(SeriesModel.gamer1).options(
                    joinedload(AccountModel.user),
                    joinedload(AccountModel.game),
                    joinedload(AccountModel.platform),
                ),
                joinedload(SeriesModel.gamer2).options(
                    joinedload(AccountModel.user),
                    joinedload(AccountModel.game),
                    joinedload(AccountModel.platform),
                ),
                joinedload(SeriesModel.participant1).joinedload(
                    TournamentRegisteredUserModel.team
                ).options(
                    joinedload(TeamModel.image),
                    joinedload(TeamModel.game),
                ),
                joinedload(SeriesModel.participant2).joinedload(
                    TournamentRegisteredUserModel.team
                ).options(
                    joinedload(TeamModel.image),
                    joinedload(TeamModel.game),
                ),
                joinedload(SeriesModel.tournament),
                selectinload(SeriesModel.matches).options(
                    selectinload(MatchModel.result)
                ),
            )
            .order_by(SeriesModel.updated_at.desc())
            .limit(limit)
        )
        result = await self.session.execute(query)
        return result.unique().scalars().all()

    def get_all_full_series_for_user_query(self, user_id, *filters):
        return self.get_full_series_query(*filters).filter(
            or_(
                SeriesModel.gamer1.has(AccountModel.user_id == user_id),
                SeriesModel.gamer2.has(AccountModel.user_id == user_id),
            )
        ).order_by(SeriesModel.updated_at.desc())

    def get_all_full_series_for_users_query(self, user1_id, user2_id, *filters):
        return self.get_full_series_query(*filters).filter(
            and_(
                SeriesModel.gamer1.has(AccountModel.user_id.in_([user1_id, user2_id])),
                SeriesModel.gamer2.has(AccountModel.user_id.in_([user1_id, user2_id])),
            )
        ).order_by(SeriesModel.updated_at.desc())

    def get_full_series_with_stages_query(self, *filters):
        return select(SeriesModel).filter(*filters).options(
            selectinload(SeriesModel.matches),
            joinedload(SeriesModel.gamer1).options(
                joinedload(AccountModel.user),
                joinedload(AccountModel.game).options(
                    joinedload(GameModel.image)
                ),
                joinedload(AccountModel.platform),
            ),
            joinedload(SeriesModel.gamer2).options(
                joinedload(AccountModel.user),
                joinedload(AccountModel.game).options(
                    joinedload(GameModel.image)
                ),
                joinedload(AccountModel.platform),
            ),
            joinedload(SeriesModel.tournament),
            joinedload(SeriesModel.stage),
            joinedload(SeriesModel.de_series),
            joinedload(SeriesModel.swiss_series),

            joinedload(SeriesModel.participant1).options(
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
            joinedload(SeriesModel.participant2).options(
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
            )
        )

    async def get_playing_series_for_user(self, user_id: int):
        """Возвращает все серии пользователя со статусом PLAYING."""
        query = self.get_full_series_query(
            or_(
                SeriesModel.gamer1.has(AccountModel.user_id == user_id),
                SeriesModel.gamer2.has(AccountModel.user_id == user_id),
            ),
            SeriesModel.status == SeriesStatus.PLAYING
        )
        result = await self.session.execute(query)
        return result.scalars().all()

    async def get_full_series_with_stages(self, *filters):
        result = await self.session.execute(self.get_full_series_with_stages_query(*filters))
        return result.scalar_one_or_none()

    async def get_all_full_series_with_stages(self, *filters):
        result = await self.session.execute(self.get_full_series_with_stages_query(*filters))
        return result.scalars().all()


