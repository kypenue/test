""" Repositories for account models. """

from sqlalchemy import select, func, or_, exists
from sqlalchemy.orm import joinedload

from backlib.repos import BaseSyncRepo, BaseAsyncRepo
from cuply.accounts.models import AccountModel
from cuply.games.models import GameModel
from cuply.matches.models import MatchModel, MatchStatus
from cuply.series.models import ForecastCompetitionBetModel, SeriesModel
from cuply.stages.models import StageParticipantModel
from cuply.tournaments.models import (
    TournamentModel,
    TournamentPaymentType,
    TournamentRegisteredUserModel,
)


class AccountSyncRepo(BaseSyncRepo):
    """ Sync repository for AccountModel. """
    model = AccountModel


class AccountAsyncRepo(BaseAsyncRepo):
    """ Async repository for AccountModel. """
    model = AccountModel

    async def lock_by_ids(self, account_ids: list[int]) -> list[AccountModel]:
        """Блокирует аккаунты в фиксированном порядке и возвращает свежие рейтинги."""
        ids = sorted(set(account_ids))
        if not ids:
            return []
        stmt = (
            select(self.model)
            .where(self.model.id.in_(ids))
            .order_by(self.model.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        res = await self.session.execute(stmt)
        return list(res.scalars().all())

    async def count_by_user(self, user_id: int) -> int:
        """ Count game accounts owned by the user. """
        stmt = select(func.count(self.model.id)).where(
            self.model.user_id == user_id,
        )
        return int(await self.session.scalar(stmt) or 0)

    async def find_duplicate_id(
            self,
            *,
            user_id: int,
            game_id: int,
            platform_id: int,
            login: str,
            exclude_id: int | None = None,
    ) -> int | None:
        """ Find an account with the same game/platform/login (case-insensitive). """
        conditions = [
            self.model.user_id == user_id,
            self.model.game_id == game_id,
            self.model.platform_id == platform_id,
            func.lower(self.model.login) == login.lower(),
        ]
        if exclude_id is not None:
            conditions.append(self.model.id != exclude_id)

        stmt = select(self.model.id).where(*conditions).limit(1)
        return await self.session.scalar(stmt)

    async def is_used_anywhere(self, account_id: int) -> bool:
        """ Check whether the account is referenced by tournaments/matches/series. """
        checks = (
            exists().where(
                TournamentRegisteredUserModel.account_id == account_id,
            ),
            exists().where(StageParticipantModel.account_id == account_id),
            exists().where(
                or_(
                    MatchModel.home_player_id == account_id,
                    MatchModel.guest_player_id == account_id,
                ),
            ),
            exists().where(
                or_(
                    SeriesModel.gamer1_id == account_id,
                    SeriesModel.gamer2_id == account_id,
                ),
            ),
            exists().where(
                ForecastCompetitionBetModel.winner_id == account_id,
            ),
        )
        return bool(await self.session.scalar(select(or_(*checks))))

    async def get_from_registrations(self, tournament_id, status):
        query = select(self.model).join(TournamentRegisteredUserModel.account).filter(
            TournamentRegisteredUserModel.tournament_id==tournament_id,
            TournamentRegisteredUserModel.status==status,
        )
        res = await self.session.execute(query)
        return [row for row in res.scalars()]

    def get_full_account_query(self, *filters):
        return select(AccountModel).filter(*filters).options(
            joinedload(AccountModel.game).options(
                joinedload(GameModel.image),
                joinedload(GameModel.cover_image),
            ),
            joinedload(AccountModel.platform),
            joinedload(AccountModel.user),
        )

    def get_leaderboard_query(self, *filters):
        """
        Строит запрос, который возвращает аккаунты вместе с количеством
        матчей, учтённых в рейтинге: только подтверждённые матчи платных
        турниров (CONFIRMED, CONFIRMED_BY_CRON, CONFIRMED_BY_ORGANIZER).
        Бесплатные турниры и NOT_NECESSARY рейтинг не меняют и в счётчик
        не попадают. Выбираются только аккаунты с количеством больше 0.
        """
        rated_statuses = (
            MatchStatus.CONFIRMED,
            MatchStatus.CONFIRMED_BY_CRON,
            MatchStatus.CONFIRMED_BY_ORGANIZER,
        )
        # Подзапрос, который для каждого аккаунта считает количество
        # завершённых матчей, влияющих на рейтинг:
        subq = (
            select(func.count(MatchModel.id))
            .join(
                TournamentModel,
                TournamentModel.id == MatchModel.tournament_id,
            )
            .where(
                MatchModel.status.in_(rated_statuses),
                TournamentModel.payment_type != TournamentPaymentType.FREE,
                or_(
                    MatchModel.home_player_id == AccountModel.id,
                    MatchModel.guest_player_id == AccountModel.id,
                )
            )
            .scalar_subquery()
        )
        query = (
            select(AccountModel, subq.label("matches_count"))
            .filter(*filters)
            .options(
                joinedload(AccountModel.game).options(
                    joinedload(GameModel.image),
                    joinedload(GameModel.cover_image),
                ),
                joinedload(AccountModel.platform),
                joinedload(AccountModel.user),
            )
            .filter(subq > 0)  # исключаем аккаунты с 0 матчей
        )
        return query

    async def get_full_account(self, *filters):
        result = await self.session.execute(self.get_full_account_query(*filters))
        return result.scalar_one_or_none()

    async def get_full_accounts(self, *filters):
        result = await self.session.execute(self.get_full_account_query(*filters))
        return result.scalars().all()
