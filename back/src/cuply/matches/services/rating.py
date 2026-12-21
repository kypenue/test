from typing import Optional
from uuid import UUID

from cuply.base.services.elo_rating import EloRatingService
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.matches.models import (
    MatchModel,
    MatchRatingChangeModel,
    MatchStatus,
)
from cuply.tournaments.models import TournamentPaymentType


class MatchRatingService:
    RATED_MATCH_STATUSES = {
        MatchStatus.CONFIRMED,
        MatchStatus.CONFIRMED_BY_CRON,
        MatchStatus.CONFIRMED_BY_ORGANIZER,
    }

    @staticmethod
    def _outcome(home_score: int, guest_score: int) -> int:
        if home_score > guest_score:
            return 1
        if home_score < guest_score:
            return -1
        return 0

    @classmethod
    def _home_score(cls, home_score: int, guest_score: int) -> float:
        outcome = cls._outcome(home_score, guest_score)
        if outcome > 0:
            return 1.0
        if outcome < 0:
            return 0.0
        return 0.5

    async def _save_changes(
            self,
            uow: AsyncUnitOfWork,
            match_id: UUID,
            home_account_id: int,
            home_old_rating: float,
            home_new_rating: float,
            guest_account_id: int,
            guest_old_rating: float,
            guest_new_rating: float,
            home_score: int,
            guest_score: int,
            is_legacy: bool,
            existing_by_account: dict[int, MatchRatingChangeModel],
    ) -> None:
        changes = (
            (
                home_account_id,
                home_old_rating,
                home_new_rating,
            ),
            (
                guest_account_id,
                guest_old_rating,
                guest_new_rating,
            ),
        )
        for account_id, old_rating, new_rating in changes:
            data = {
                "old_rating": old_rating,
                "new_rating": new_rating,
                "home_score": home_score,
                "guest_score": guest_score,
                "is_legacy": is_legacy,
            }
            existing = existing_by_account.get(account_id)
            if existing is not None:
                await uow.match_rating_repo.edit_one(existing.id, data)
            else:
                await uow.match_rating_repo.add_one({
                    "match_id": match_id,
                    "account_id": account_id,
                    **data,
                })

    async def apply_for_match(
            self,
            uow: AsyncUnitOfWork,
            match_id: UUID,
            final_status: MatchStatus,
            home_score: int,
            guest_score: int,
            was_already_confirmed: bool = False,
            previous_home_score: Optional[int] = None,
            previous_guest_score: Optional[int] = None,
    ) -> bool:
        """
        Синхронизирует рейтинг аккаунтов с подтверждённым результатом матча.

        Повторное сохранение того же исхода ничего не меняет. Если исход
        изменился, ранее применённое изменение откатывается по журналу и
        применяется новое. Для уже подтверждённых до появления журнала
        матчей в первый раз применяется только разница между старым и новым
        исходом. Возвращает True, если рейтинг хотя бы одного аккаунта
        изменился.
        """
        if final_status not in self.RATED_MATCH_STATUSES:
            return False

        # Сериализует одновременные сохранения результата одного матча
        # (например, два воркера автоподтверждения или двойной клик).
        await uow.match_repo.lock_by_id(match_id)

        match = await uow.match_repo.get_full_match(MatchModel.id == match_id)
        if match is None or match.tournament_id is None:
            return False

        tournament = await uow.tournament_repo.find_one(id=match.tournament_id)
        if tournament is None or tournament.payment_type == TournamentPaymentType.FREE:
            return False

        home_account_id = match.home_player_id
        guest_account_id = match.guest_player_id
        if (
                home_account_id is None
                or guest_account_id is None
                or home_account_id == guest_account_id
        ):
            return False

        existing_rows = await uow.match_rating_repo.find_by_match(match_id)
        existing_by_account = {row.account_id: row for row in existing_rows}
        new_home_score = self._home_score(home_score, guest_score)
        new_outcome = self._outcome(home_score, guest_score)

        # Заблокированные строки аккаунтов в фиксированном порядке —
        # защита от гонки при одновременном закрытии двух матчей игрока.
        accounts = await uow.account_repo.lock_by_ids(
            [home_account_id, guest_account_id]
        )
        accounts_by_id = {account.id: account for account in accounts}
        home_account = accounts_by_id.get(home_account_id)
        guest_account = accounts_by_id.get(guest_account_id)
        if home_account is None or guest_account is None:
            return False

        current_home_rating = home_account.rating
        current_guest_rating = guest_account.rating
        ledger_home_old_rating = current_home_rating
        ledger_guest_old_rating = current_guest_rating

        known_rows = [
            row for row in existing_rows
            if row.account_id in {home_account_id, guest_account_id}
        ]

        if known_rows:
            latest_row = known_rows[0]
            stored_outcome = self._outcome(
                latest_row.home_score,
                latest_row.guest_score,
            )

            if stored_outcome == new_outcome:
                # Тот же исход (возможно, уточнён только счёт) — рейтинг
                # не трогаем, но сохраняем актуальный счёт в журнале.
                for row in known_rows:
                    if (
                            row.home_score != home_score
                            or row.guest_score != guest_score
                    ):
                        await uow.match_rating_repo.edit_one(
                            row.id,
                            {
                                "home_score": home_score,
                                "guest_score": guest_score,
                            },
                        )
                return False

            is_legacy = any(row.is_legacy for row in known_rows)

            if is_legacy:
                old_home_score = self._home_score(
                    latest_row.home_score,
                    latest_row.guest_score,
                )
                new_home_rating, new_guest_rating = (
                    EloRatingService.update_ratings_for_outcome_change(
                        current_home_rating,
                        current_guest_rating,
                        old_home_score,
                        new_home_score,
                    )
                )
                # Историческое начисление по-прежнему сидит в рейтинге,
                # поэтому и дальше корректируем только разницу исходов.
                new_is_legacy = True
            else:
                home_row = existing_by_account.get(home_account_id)
                guest_row = existing_by_account.get(guest_account_id)
                restored_home_rating = current_home_rating
                restored_guest_rating = current_guest_rating
                if home_row is not None:
                    restored_home_rating += (
                        home_row.old_rating - home_row.new_rating
                    )
                if guest_row is not None:
                    restored_guest_rating += (
                        guest_row.old_rating - guest_row.new_rating
                    )
                restored_home_rating = max(
                    restored_home_rating,
                    EloRatingService.MIN_RATING,
                )
                restored_guest_rating = max(
                    restored_guest_rating,
                    EloRatingService.MIN_RATING,
                )
                # В журнале храним рейтинг ДО начисления за этот матч, чтобы
                # при следующей правке снова откатиться к нему и применить
                # новый исход, а не наслаивать исходы друг на друга.
                ledger_home_old_rating = restored_home_rating
                ledger_guest_old_rating = restored_guest_rating
                new_home_rating, new_guest_rating = (
                    EloRatingService.update_ratings_for_match(
                        restored_home_rating,
                        restored_guest_rating,
                        new_home_score,
                    )
                )
                new_is_legacy = False

            await self._save_changes(
                uow=uow,
                match_id=match_id,
                home_account_id=home_account_id,
                home_old_rating=ledger_home_old_rating,
                home_new_rating=new_home_rating,
                guest_account_id=guest_account_id,
                guest_old_rating=ledger_guest_old_rating,
                guest_new_rating=new_guest_rating,
                home_score=home_score,
                guest_score=guest_score,
                is_legacy=new_is_legacy,
                existing_by_account=existing_by_account,
            )
        elif was_already_confirmed:
            # Матч был подтверждён до появления журнала: старое начисление
            # уже сидит в рейтинге. Не начисляем новый результат целиком,
            # а только корректируем разницу исходов.
            if (
                    previous_home_score is not None
                    and previous_guest_score is not None
            ):
                old_home_score = self._home_score(
                    previous_home_score,
                    previous_guest_score,
                )
            else:
                old_home_score = new_home_score

            new_home_rating, new_guest_rating = (
                EloRatingService.update_ratings_for_outcome_change(
                    current_home_rating,
                    current_guest_rating,
                    old_home_score,
                    new_home_score,
                )
            )
            await self._save_changes(
                uow=uow,
                match_id=match_id,
                home_account_id=home_account_id,
                home_old_rating=current_home_rating,
                home_new_rating=new_home_rating,
                guest_account_id=guest_account_id,
                guest_old_rating=current_guest_rating,
                guest_new_rating=new_guest_rating,
                home_score=home_score,
                guest_score=guest_score,
                is_legacy=True,
                existing_by_account=existing_by_account,
            )
        else:
            new_home_rating, new_guest_rating = (
                EloRatingService.update_ratings_for_match(
                    current_home_rating,
                    current_guest_rating,
                    new_home_score,
                )
            )
            await self._save_changes(
                uow=uow,
                match_id=match_id,
                home_account_id=home_account_id,
                home_old_rating=current_home_rating,
                home_new_rating=new_home_rating,
                guest_account_id=guest_account_id,
                guest_old_rating=current_guest_rating,
                guest_new_rating=new_guest_rating,
                home_score=home_score,
                guest_score=guest_score,
                is_legacy=False,
                existing_by_account=existing_by_account,
            )

        for row in existing_rows:
            if row.account_id not in {home_account_id, guest_account_id}:
                await uow.match_rating_repo.delete_one(row.id)

        rating_changed = (
            new_home_rating != current_home_rating
            or new_guest_rating != current_guest_rating
        )
        if new_home_rating != current_home_rating:
            await uow.account_repo.edit_one(
                home_account_id,
                {"rating": new_home_rating},
            )
        if new_guest_rating != current_guest_rating:
            await uow.account_repo.edit_one(
                guest_account_id,
                {"rating": new_guest_rating},
            )
        return rating_changed
