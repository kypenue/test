"""Автоматическое продвижение участников по сетке SE/DE.

Включается для этапов с round_switch_mode == AUTO. Продвижение идёт по
одной завершённой серии: победитель (и проигравший в DE) сразу попадает
в следующую серию; как только известны оба соперника, создаются матчи.
Раунд закрывается сам, когда все его серии завершены; этап завершается
после финала. Ручной режим (MANUAL) этот сервис не трогает.
"""
from collections import deque
from dataclasses import dataclass
from typing import Optional
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import delete, select
from starlette import status as http_status

from backlib.repo_helpers import raise_not_found_if_none
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.matches.models import (
    MatchModel,
    MatchResultModel,
    MatchScoreLogAction,
    MatchStatus,
)
from cuply.series.models import (
    DESeriesBranchType,
    DESeriesModel,
    SESeriesModel,
    SeriesModel,
    SeriesStatus,
)
from cuply.series.services.forecast_competition import ForecastCompetitionBetService
from cuply.stages.models import (
    DoubleEliminationStageModel,
    DoubleEliminationStageRoundStatuses,
    RoundSwitchMode,
    SingleEliminationStageModel,
    SingleEliminationStageRoundStatuses,
    StageModel,
    TournamentStageStatus,
    TournamentStageTypes,
)
from cuply.stages.services.de.round import DERoundService
from cuply.stages.services.se.round import SERoundService
from cuply.tournaments.services.tournaments import get_participant_id


@dataclass
class StageContext:
    stage: StageModel
    stage_type: TournamentStageTypes
    rounds: list
    wrappers: list
    wrapper_by_id: dict
    wrapper_by_series_id: dict
    final_round_number: int
    se_stage: Optional[SingleEliminationStageModel] = None
    de_stage: Optional[DoubleEliminationStageModel] = None


class StageAutoProgressionService:
    def __init__(self):
        self.se_round_service = SERoundService()
        self.de_round_service = DERoundService()
        self.forecast_bets_service = ForecastCompetitionBetService()

    # ------------------------------------------------------------------
    # Загрузка и проверки
    # ------------------------------------------------------------------
    async def _build_context(
        self,
        uow: AsyncUnitOfWork,
        stage: StageModel,
    ) -> Optional[StageContext]:
        if stage.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            se_stage = await uow.se_stage.get_full_stage_fresh(
                SingleEliminationStageModel.stage_id == stage.id,
            )
            if se_stage is None:
                return None
            rounds = list(se_stage.rounds)
            wrappers = [w for r in rounds for w in r.series]
            return StageContext(
                stage=stage,
                stage_type=stage.stage_type,
                rounds=rounds,
                wrappers=wrappers,
                wrapper_by_id={w.id: w for w in wrappers},
                wrapper_by_series_id={w.series_id: w for w in wrappers},
                final_round_number=max((r.round_number for r in rounds), default=0),
                se_stage=se_stage,
            )
        if stage.stage_type == TournamentStageTypes.DOUBLE_ELIMINATION:
            de_stage = await uow.de_stage.get_full_stage_fresh(
                DoubleEliminationStageModel.stage_id == stage.id,
            )
            if de_stage is None:
                return None
            rounds = list(de_stage.rounds)
            wrappers = [w for r in rounds for w in r.series]
            return StageContext(
                stage=stage,
                stage_type=stage.stage_type,
                rounds=rounds,
                wrappers=wrappers,
                wrapper_by_id={w.id: w for w in wrappers},
                wrapper_by_series_id={w.series_id: w for w in wrappers},
                final_round_number=max((r.round_number for r in rounds), default=0),
                de_stage=de_stage,
            )
        return None

    @staticmethod
    def _is_auto_stage(stage: StageModel) -> bool:
        return (
            stage.stage_type in (
                TournamentStageTypes.SINGLE_ELIMINATION,
                TournamentStageTypes.DOUBLE_ELIMINATION,
            )
            and str(stage.round_switch_mode) == RoundSwitchMode.AUTO.value
        )

    def _round_service(self, ctx: StageContext):
        if ctx.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            return self.se_round_service
        return self.de_round_service

    def _round_started_status(self, ctx: StageContext):
        if ctx.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            return SingleEliminationStageRoundStatuses.ROUND_STARTED
        return DoubleEliminationStageRoundStatuses.ROUND_STARTED

    def _round_ended_status(self, ctx: StageContext):
        if ctx.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            return SingleEliminationStageRoundStatuses.ROUND_ENDED
        return DoubleEliminationStageRoundStatuses.ROUND_ENDED

    # ------------------------------------------------------------------
    # Связи и вклады завершённых серий
    # ------------------------------------------------------------------
    def _incoming_feeders(self, ctx: StageContext, target) -> list[tuple]:
        result = []
        for wrapper in ctx.wrappers:
            if wrapper.id == target.id:
                continue
            if getattr(wrapper, "next_winner_id", None) == target.id:
                result.append((wrapper, "winner"))
            if getattr(wrapper, "next_loser_id", None) == target.id:
                result.append((wrapper, "loser"))
        return result

    def _downstream_targets(self, ctx: StageContext, wrapper) -> list[tuple]:
        targets = []
        next_winner = getattr(wrapper, "next_winner_id", None)
        if next_winner and next_winner in ctx.wrapper_by_id:
            targets.append((ctx.wrapper_by_id[next_winner], "winner"))
        next_loser = getattr(wrapper, "next_loser_id", None)
        if next_loser and next_loser in ctx.wrapper_by_id:
            targets.append((ctx.wrapper_by_id[next_loser], "loser"))
        return targets

    def _contribution(self, ctx: StageContext, feeder, kind: str) -> tuple[bool, Optional[int]]:
        series: SeriesModel = feeder.series
        if series.status not in (SeriesStatus.PLAYED, SeriesStatus.WALK_OVER):
            return False, None
        service = self._round_service(ctx)
        winner_id, loser_id = service._winner_loser(series)
        if kind == "winner":
            return True, winner_id
        return True, loser_id

    @staticmethod
    def _winner_loser(series: SeriesModel):
        if series.status == SeriesStatus.WALK_OVER:
            if series.gamer1_id is not None:
                return series.gamer1_id, None
            if series.gamer2_id is not None:
                return series.gamer2_id, None
            return None, None
        if series.status != SeriesStatus.PLAYED:
            return None, None
        if series.gamer1_score is None or series.gamer2_score is None:
            return None, None
        if series.gamer1_score > series.gamer2_score:
            return series.gamer1_id, series.gamer2_id
        if series.gamer2_score > series.gamer1_score:
            return series.gamer2_id, series.gamer1_id
        return None, None

    # ------------------------------------------------------------------
    # Основное продвижение
    # ------------------------------------------------------------------
    async def _resolve_target(self, uow: AsyncUnitOfWork, ctx: StageContext, target):
        series: SeriesModel = target.series
        if series.status in (SeriesStatus.PLAYED, SeriesStatus.WALK_OVER, SeriesStatus.PLAYING):
            return None

        await uow.series.lock_by_id(series.id)
        incoming = self._incoming_feeders(ctx, target)
        if not incoming:
            return None

        contributions: list[tuple] = []
        unresolved = False
        for feeder, kind in incoming:
            resolved, gamer_id = self._contribution(ctx, feeder, kind)
            if not resolved:
                unresolved = True
            contributions.append((feeder, kind, resolved, gamer_id))

        if unresolved:
            # Показываем уже известного соперника в следующей серии сразу,
            # не дожидаясь второй половины пары. Статус серии остаётся
            # NOT_ASSIGNED, пока неизвестны оба участника.
            known = [gamer for _, _, resolved, gamer in contributions if resolved and gamer is not None]
            if len(known) == 1 and series.gamer1_id is None and series.gamer2_id is None:
                gamer_id = known[0]
                participant_id = await get_participant_id(uow, series.tournament_id, gamer_id)
                await uow.series.edit_one(series.id, {
                    "gamer1_id": gamer_id,
                    "participant1_id": participant_id,
                    "gamer1_score": 0,
                    "gamer2_score": 0,
                })
                series.gamer1_id = gamer_id
                series.participant1_id = participant_id
                series.gamer1_score = 0
                series.gamer2_score = 0
            return None

        resolved_gamers = [gamer for _, _, _, gamer in contributions]
        non_none = [gamer for gamer in resolved_gamers if gamer is not None]

        round_number = target.round.round_number
        is_final_round = round_number == ctx.final_round_number
        service = self._round_service(ctx)
        stats = service._participant_order_stats(ctx.wrappers)

        gamer1_id = gamer2_id = None
        gamer1_score = 0
        gamer2_score = 0

        if ctx.stage_type == TournamentStageTypes.DOUBLE_ELIMINATION and is_final_round:
            upper_gamer = None
            other_gamer = None
            for feeder, kind, _, gamer in contributions:
                is_upper = (
                    getattr(feeder, "branch_type", None) == DESeriesBranchType.WINNER
                    and kind == "winner"
                )
                if is_upper:
                    upper_gamer = gamer
                else:
                    other_gamer = gamer
            if non_none:
                if upper_gamer is not None:
                    gamer1_id = upper_gamer
                    gamer2_id = other_gamer if other_gamer is not None else next(
                        (g for g in non_none if g != upper_gamer), None
                    )
                elif other_gamer is not None:
                    gamer1_id = other_gamer
                else:
                    gamer1_id = non_none[0]
                if gamer1_id is not None and gamer2_id is None:
                    pass
                if (
                    ctx.de_stage is not None
                    and ctx.de_stage.winner_bracket_advantage
                    and gamer1_id is not None
                    and gamer2_id is not None
                ):
                    gamer1_score = 1
        else:
            if len(non_none) >= 2:
                gamer1_id, gamer2_id = service._order_gamers(non_none[:2], stats)
            elif len(non_none) == 1:
                gamer1_id = non_none[0]

        if ctx.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            new_status = await service._setup_next_series(
                uow=uow,
                tournament_id=series.tournament_id,
                se_stage=ctx.se_stage,
                target_se_series=target,
                gamer1_id=gamer1_id,
                gamer2_id=gamer2_id,
                round_number=round_number,
                final_round_number=ctx.final_round_number,
            )
        else:
            new_status = await service._setup_next_series(
                uow=uow,
                tournament_id=series.tournament_id,
                de_stage=ctx.de_stage,
                target_de_series=target,
                gamer1_id=gamer1_id,
                gamer2_id=gamer2_id,
                round_number=round_number,
                final_round_number=ctx.final_round_number,
                gamer1_score=gamer1_score,
                gamer2_score=gamer2_score,
            )

        participant1_id = await get_participant_id(uow, series.tournament_id, gamer1_id)
        participant2_id = await get_participant_id(uow, series.tournament_id, gamer2_id)
        series.gamer1_id = gamer1_id
        series.gamer2_id = gamer2_id
        series.participant1_id = participant1_id
        series.participant2_id = participant2_id
        series.gamer1_score = gamer1_score
        series.gamer2_score = gamer2_score
        series.status = new_status

        if new_status in (SeriesStatus.PLAYING, SeriesStatus.WALK_OVER):
            await self._activate_round(uow, ctx, target.round)
        return new_status

    async def _activate_round(self, uow: AsyncUnitOfWork, ctx: StageContext, round_obj) -> None:
        if round_obj.status in (
            self._round_started_status(ctx),
            self._round_ended_status(ctx),
        ):
            return
        if ctx.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            await uow.se_rounds.edit_one(round_obj.id, {
                "status": SingleEliminationStageRoundStatuses.ROUND_STARTED,
            })
        else:
            await uow.de_rounds.edit_one(round_obj.id, {
                "status": DoubleEliminationStageRoundStatuses.ROUND_STARTED,
            })
        round_obj.status = self._round_started_status(ctx)

    async def _close_round_if_complete(
        self,
        uow: AsyncUnitOfWork,
        ctx: StageContext,
        round_obj,
    ) -> None:
        if round_obj.status != self._round_started_status(ctx):
            return
        wrappers = list(round_obj.series)
        if not wrappers:
            return
        if any(
            wrapper.series.status not in (SeriesStatus.PLAYED, SeriesStatus.WALK_OVER)
            for wrapper in wrappers
        ):
            return

        all_series = [wrapper.series for wrapper in wrappers]
        await self.forecast_bets_service.set_bet_points_to_series(uow, all_series)

        ended_status = self._round_ended_status(ctx)
        if ctx.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            await uow.se_rounds.edit_one(round_obj.id, {"status": ended_status})
        else:
            await uow.de_rounds.edit_one(round_obj.id, {"status": ended_status})
        round_obj.status = ended_status

        next_round = next(
            (r for r in ctx.rounds if r.round_number == round_obj.round_number + 1),
            None,
        )
        if next_round is None:
            await uow.stages_repo.edit_one(ctx.stage.id, {
                "status": TournamentStageStatus.STAGE_ENDED,
            })
            ctx.stage.status = TournamentStageStatus.STAGE_ENDED

        if ctx.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            await self.se_round_service._set_participants_statuses(
                uow, ctx.stage.id, round_obj,
            )
        else:
            await self.de_round_service._set_participants_statuses(
                uow, ctx.stage.id, round_obj,
            )

    async def _propagate_completed(
        self,
        uow: AsyncUnitOfWork,
        ctx: StageContext,
        start_wrapper_ids: list,
    ) -> None:
        queue = deque(start_wrapper_ids)
        processed: set = set()
        while queue:
            wrapper_id = queue.popleft()
            if wrapper_id in processed:
                continue
            processed.add(wrapper_id)
            wrapper = ctx.wrapper_by_id.get(wrapper_id)
            if wrapper is None:
                continue
            if wrapper.series.status not in (SeriesStatus.PLAYED, SeriesStatus.WALK_OVER):
                continue

            await self._close_round_if_complete(uow, ctx, wrapper.round)

            for target, _kind in self._downstream_targets(ctx, wrapper):
                new_status = await self._resolve_target(uow, ctx, target)
                if new_status == SeriesStatus.WALK_OVER:
                    queue.append(target.id)
                if new_status is not None:
                    await self._close_round_if_complete(uow, ctx, target.round)

    # ------------------------------------------------------------------
    # Сброс следующих серий при изменении результата
    # ------------------------------------------------------------------
    async def _collect_downstream_wrappers(self, ctx: StageContext, wrapper) -> list:
        result = []
        visited = set()
        stack = [target for target, _ in self._downstream_targets(ctx, wrapper)]
        while stack:
            target = stack.pop()
            if target.id in visited:
                continue
            visited.add(target.id)
            result.append(target)
            next_winner = getattr(target, "next_winner_id", None)
            if next_winner in ctx.wrapper_by_id:
                stack.append(ctx.wrapper_by_id[next_winner])
            next_loser = getattr(target, "next_loser_id", None)
            if next_loser in ctx.wrapper_by_id:
                stack.append(ctx.wrapper_by_id[next_loser])
        return result

    async def _downstream_has_results(
        self,
        uow: AsyncUnitOfWork,
        ctx: StageContext,
        wrapper,
    ) -> bool:
        downstream = await self._collect_downstream_wrappers(ctx, wrapper)
        series_ids = [target.series_id for target in downstream if target.series_id]
        if not series_ids:
            return False
        row = (
            await uow.session.execute(
                select(MatchModel.id)
                .where(
                    MatchModel.series_id.in_(series_ids),
                    (
                        MatchModel.status.notin_([
                            MatchStatus.INITIAL_ACTIVE,
                            MatchStatus.INITIAL_DISABLED,
                        ])
                    ),
                )
                .limit(1)
            )
        ).first()
        if row is not None:
            return True
        result_row = (
            await uow.session.execute(
                select(MatchResultModel.id)
                .join(MatchModel, MatchModel.id == MatchResultModel.match_id)
                .where(MatchModel.series_id.in_(series_ids))
                .limit(1)
            )
        ).first()
        return result_row is not None

    async def _reset_downstream(
        self,
        uow: AsyncUnitOfWork,
        ctx: StageContext,
        wrapper,
    ) -> None:
        downstream = await self._collect_downstream_wrappers(ctx, wrapper)
        if not downstream:
            return
        affected_rounds = []
        for target in downstream:
            if target.series_id:
                await uow.session.execute(
                    delete(MatchModel).where(MatchModel.series_id == target.series_id)
                )
            await uow.series.edit_one(target.series_id, {
                "gamer1_id": None,
                "gamer2_id": None,
                "participant1_id": None,
                "participant2_id": None,
                "gamer1_score": 0,
                "gamer2_score": 0,
                "status": SeriesStatus.NOT_ASSIGNED,
            })
            target.series.gamer1_id = None
            target.series.gamer2_id = None
            target.series.participant1_id = None
            target.series.participant2_id = None
            target.series.gamer1_score = 0
            target.series.gamer2_score = 0
            target.series.status = SeriesStatus.NOT_ASSIGNED
            if target.round not in affected_rounds:
                affected_rounds.append(target.round)

        # Если следующие раунды успели автоматически закрыться (например,
        # из-за череды walkover), открываем их заново для пересборки.
        if affected_rounds:
            if ctx.stage.status == TournamentStageStatus.STAGE_ENDED:
                await uow.stages_repo.edit_one(ctx.stage.id, {
                    "status": TournamentStageStatus.STAGE_STARTED,
                })
                ctx.stage.status = TournamentStageStatus.STAGE_STARTED
            for round_obj in affected_rounds:
                if round_obj.status == self._round_ended_status(ctx):
                    if ctx.stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
                        await uow.se_rounds.edit_one(round_obj.id, {
                            "status": SingleEliminationStageRoundStatuses.ROUND_STARTED,
                        })
                    else:
                        await uow.de_rounds.edit_one(round_obj.id, {
                            "status": DoubleEliminationStageRoundStatuses.ROUND_STARTED,
                        })
                    round_obj.status = self._round_started_status(ctx)

    # ------------------------------------------------------------------
    # Публичные методы
    # ------------------------------------------------------------------
    @staticmethod
    async def _get_fresh_series(uow: AsyncUnitOfWork, series_id: UUID):
        return (
            await uow.session.execute(
                select(SeriesModel)
                .where(SeriesModel.id == series_id)
                .execution_options(populate_existing=True)
            )
        ).scalar_one_or_none()

    async def validate_result_change(
        self,
        uow: AsyncUnitOfWork,
        series_id: UUID,
    ) -> None:
        """Запрещает менять результат, если в следующих сериях уже есть результаты."""
        series = await self._get_fresh_series(uow, series_id)
        if series is None:
            return
        stage = await uow.stages_repo.find_one(id=series.stage_id)
        if stage is None or not self._is_auto_stage(stage):
            return

        await uow.series.lock_stage(stage.id)
        ctx = await self._build_context(uow, stage)
        if ctx is None:
            return
        wrapper = ctx.wrapper_by_series_id.get(series_id)
        if wrapper is None:
            return
        if await self._downstream_has_results(uow, ctx, wrapper):
            raise HTTPException(
                status_code=http_status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Нельзя изменить результат: в следующих сериях уже есть "
                    "результаты. Сначала отмените или измените их."
                ),
            )

    async def advance_after_series_completion(
        self,
        uow: AsyncUnitOfWork,
        series_id: UUID,
        reset_downstream: bool = False,
    ) -> None:
        """Продвигает завершённую серию по сетке в автоматическом режиме."""
        series = await self._get_fresh_series(uow, series_id)
        if series is None:
            return
        stage = await uow.stages_repo.find_one(id=series.stage_id)
        if stage is None or not self._is_auto_stage(stage):
            return

        await uow.series.lock_stage(stage.id)
        ctx = await self._build_context(uow, stage)
        if ctx is None:
            return
        wrapper = ctx.wrapper_by_series_id.get(series_id)
        if wrapper is None:
            return

        if reset_downstream:
            await self._reset_downstream(uow, ctx, wrapper)

        if wrapper.series.status in (SeriesStatus.PLAYED, SeriesStatus.WALK_OVER):
            await self._close_round_if_complete(uow, ctx, wrapper.round)
            await self._propagate_completed(uow, ctx, [wrapper.id])

    async def advance_stage_after_start(
        self,
        uow: AsyncUnitOfWork,
        stage: StageModel,
    ) -> None:
        """Продвигает bye/walkover серии после ручного старта раунда."""
        if not self._is_auto_stage(stage):
            return
        await uow.series.lock_stage(stage.id)
        ctx = await self._build_context(uow, stage)
        if ctx is None:
            return
        started_ids = [
            wrapper.id
            for wrapper in ctx.wrappers
            if wrapper.series.status == SeriesStatus.WALK_OVER
            and str(wrapper.round.status) in (
                SingleEliminationStageRoundStatuses.ROUND_STARTED,
                DoubleEliminationStageRoundStatuses.ROUND_STARTED,
            )
        ]
        if started_ids:
            await self._propagate_completed(uow, ctx, started_ids)
            await uow.commit()
