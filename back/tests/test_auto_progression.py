"""Интеграционные тесты автопереключения раундов, изменения результата и журнала счёта.

Запуск (в контейнере приложения, где доступны зависимости и БД):
    PYTHONPATH=/fastapi_cuply python tests/test_auto_progression.py
или через pytest.
"""
import asyncio
import datetime as dt
import uuid

from fastapi import HTTPException
from sqlalchemy import delete, select

from cuply.accounts.models import AccountModel
from cuply.auth.models import UserModel
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.matches.models import (
    MatchModel,
    MatchResultModel,
    MatchScoreLogAction,
    MatchScoreLogModel,
    MatchStatus,
)
from cuply.matches.schemas.results import MatchResultCreateOrUpdateSchemaDto
from cuply.matches.services.results import MatchResultService
from cuply.matches.services.score_logs import MatchScoreLogService
from cuply.series.models import SeriesModel, SeriesStatus
from cuply.stages.models import (
    DoubleEliminationStageModel,
    DoubleEliminationStageRoundStatuses,
    RoundSwitchMode,
    SingleEliminationStageModel,
    SingleEliminationStageRoundStatuses,
    StageModel,
    StageParticipantModel,
    StageParticipantStatus,
    TournamentStageStatus,
    TournamentStageTypes,
)
from cuply.stages.services.de.draw import DEDrawService
from cuply.stages.services.de.round import DERoundService
from cuply.stages.services.se.draw import SEDrawService
from cuply.stages.services.se.round import SERoundService
from cuply.stages.services.stages import TournamentStageService
from cuply.tournaments.models import (
    LifecycleTournamentStatus,
    RegistrationStatus,
    RegistrationTypes,
    TournamentModel,
    TournamentPaymentType,
    TournamentRegisteredUserModel,
)
from cuply.users.models import SystemRoleTypes

GAME_ID = 1
PLATFORM_ID = 1


def unique_scenario() -> str:
    return f"t{uuid.uuid4().hex[:10]}"


async def create_user(uow: AsyncUnitOfWork, prefix: str) -> tuple[int, int]:
    suffix = uuid.uuid4().hex[:10]
    username = f"{prefix}_{suffix}"
    user_id = await uow.user_repo.add_one({
        "email": f"{username}@example.com",
        "hashed_password": "x",
        "name": "Test",
        "surname": "User",
        "birth_date": dt.date(1990, 1, 1),
        "username": username,
        "is_active": True,
        "is_verified": True,
    })
    account_id = await uow.account_repo.add_one({
        "game_id": GAME_ID,
        "platform_id": PLATFORM_ID,
        "login": f"acc_{suffix}",
        "user_id": user_id,
    })
    return user_id, account_id


async def create_tournament_with_stage(
    *,
    participants: int,
    stage_type: TournamentStageTypes,
    mode: RoundSwitchMode = RoundSwitchMode.AUTO,
    game_number: int = 1,
    final_game_number: int = 1,
    winner_bracket_advantage: bool = False,
) -> dict:
    prefix = unique_scenario()
    now = dt.datetime.now(dt.timezone.utc)
    async with AsyncUnitOfWork() as uow:
        creator_id, _ = await create_user(uow, f"org_{prefix}")
        participant_specs = []
        for index in range(participants):
            user_id, account_id = await create_user(uow, f"pl_{prefix}_{index}")
            participant_specs.append((user_id, account_id))

        tournament_id = await uow.tournament_repo.add_one({
            "name": f"Test {prefix}",
            "creator_id": creator_id,
            "game_id": GAME_ID,
            "registration_type": RegistrationTypes.REGISTRATION,
            "registration_start": now,
            "registration_end": now,
            "min_age": 0,
            "tournament_start": now,
            "tournament_end": now + dt.timedelta(days=1),
            "lifecycle_status": LifecycleTournamentStatus.TOURNAMENT_STARTED,
            "payment_type": TournamentPaymentType.FREE,
            "is_forecast_competition_allowed": False,
            "teams_used": False,
        })

        stage_id = await uow.stages_repo.add_one({
            "tournament_id": tournament_id,
            "order_number": 1,
            "status": TournamentStageStatus.STAGE_NOT_STARTED,
            "stage_type": stage_type,
            "round_switch_mode": mode,
        })

        if stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            nested_stage_id = await uow.se_stage.add_one({
                "stage_id": stage_id,
                "game_number": game_number,
                "final_game_number": final_game_number,
            })
        else:
            nested_stage_id = await uow.de_stage.add_one({
                "stage_id": stage_id,
                "game_number": game_number,
                "final_game_number": final_game_number,
                "winner_bracket_advantage": winner_bracket_advantage,
            })

        for _user_id, account_id in participant_specs:
            await uow.registration_repo.add_one({
                "tournament_id": tournament_id,
                "account_id": account_id,
                "status": RegistrationStatus.APPROVED,
            })
        await uow.commit()

        stage = await uow.stages_repo.get_full_tournament_stage(
            StageModel.id == stage_id,
        )
        stage_service = TournamentStageService()
        await stage_service.start_stage(uow, stage, None)
        await uow.commit()

    async with AsyncUnitOfWork() as uow:
        creator = await uow.user_repo.find_one(id=creator_id)
        stage = await uow.stages_repo.get_full_tournament_stage(
            StageModel.id == stage_id,
        )
        if stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            first_round = min(stage.se_stage.rounds, key=lambda r: r.round_number)
            await SEDrawService().draw_all(
                uow, tournament_id, stage_id, stage.se_stage.id,
                first_round.id, creator,
            )
        else:
            first_round = min(stage.de_stage.rounds, key=lambda r: r.round_number)
            await DEDrawService().draw_all(
                uow, tournament_id, stage_id, stage.de_stage.id,
                first_round.id, creator,
            )

    async with AsyncUnitOfWork() as uow:
        creator = await uow.user_repo.find_one(id=creator_id)
        if stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            await SERoundService().start_round(
                uow, tournament_id, stage_id, nested_stage_id,
                first_round.id, creator,
            )
        else:
            await DERoundService().start_round(
                uow, tournament_id, stage_id, nested_stage_id,
                first_round.id, creator,
            )
        await uow.commit()
    return {
        "tournament_id": tournament_id,
        "stage_id": stage_id,
        "nested_stage_id": nested_stage_id,
        "creator_id": creator_id,
        "participants": participant_specs,
        "stage_type": stage_type,
    }


async def load_series_map(tournament_id: int):
    async with AsyncUnitOfWork() as uow:
        series_list = await uow.series.get_all_full_series(
            SeriesModel.tournament_id == tournament_id,
        )
        return {
            series.id: {
                "id": series.id,
                "number": series.number,
                "status": series.status,
                "gamer1_id": series.gamer1_id,
                "gamer2_id": series.gamer2_id,
                "gamer1_score": series.gamer1_score,
                "gamer2_score": series.gamer2_score,
                "matches": [
                    {
                        "id": match.id,
                        "match_number": match.match_number,
                        "status": match.status,
                        "home_player_id": match.home_player_id,
                        "guest_player_id": match.guest_player_id,
                        "has_result": bool(match.result),
                    }
                    for match in sorted(series.matches, key=lambda m: m.match_number)
                ],
            }
            for series in series_list
        }


async def load_stage_rounds(stage_id: int, stage_type: TournamentStageTypes):
    async with AsyncUnitOfWork() as uow:
        if stage_type == TournamentStageTypes.SINGLE_ELIMINATION:
            stage = await uow.se_stage.get_full_stage_fresh(
                SingleEliminationStageModel.stage_id == stage_id,
            )
            return [
                {
                    "id": r.id,
                    "round_number": r.round_number,
                    "status": r.status,
                    "series_ids": [w.series_id for w in r.series],
                    "next_winner_ids": [w.next_winner_id for w in r.series],
                }
                for r in stage.rounds
            ]
        stage = await uow.de_stage.get_full_stage_fresh(
            DoubleEliminationStageModel.stage_id == stage_id,
        )
        return [
            {
                "id": r.id,
                "round_number": r.round_number,
                "status": r.status,
                "series_ids": [w.series_id for w in r.series],
                "next_winner_ids": [w.next_winner_id for w in r.series],
                "next_loser_ids": [w.next_loser_id for w in r.series],
            }
            for r in stage.rounds
        ]


async def load_stage_status(stage_id: int):
    async with AsyncUnitOfWork() as uow:
        stage = await uow.stages_repo.find_one(id=stage_id)
        return stage.status


async def play_series(
    tournament_id: int,
    series_id,
    creator_id: int,
    *,
    winner_is_gamer1: bool = True,
    wins_needed: int = 2,
) -> None:
    """Подтверждает матчи серии организатором до её завершения."""
    for _ in range(10):
        async with AsyncUnitOfWork() as uow:
            series = await uow.series.get_full_series(SeriesModel.id == series_id)
            if series.status != SeriesStatus.PLAYING:
                return
            active_matches = [
                m for m in series.matches
                if m.status == MatchStatus.INITIAL_ACTIVE
            ]
            if not active_matches:
                return
            match = sorted(active_matches, key=lambda m: m.match_number)[0]
            winner_id = series.gamer1_id if winner_is_gamer1 else series.gamer2_id
            if match.home_player_id == winner_id:
                home_score, guest_score = 1, 0
            else:
                home_score, guest_score = 0, 1
            creator = await uow.user_repo.find_one(id=creator_id)
            await MatchResultService().set_match_result(
                tournament_id=tournament_id,
                series_id=series_id,
                match_id=match.id,
                schema=MatchResultCreateOrUpdateSchemaDto(
                    home_score=home_score,
                    guest_score=guest_score,
                ),
                uow=uow,
                user=creator,
            )
    raise AssertionError(f"Series {series_id} did not finish in time")


async def play_series_until_status(tournament_id, series_id, creator_id, wins_needed=2):
    await play_series(tournament_id, series_id, creator_id, wins_needed=wins_needed)


async def assert_series_played(tournament_id, series_id):
    series = (await load_series_map(tournament_id))[series_id]
    assert series["status"] == SeriesStatus.PLAYED, series
    return series


async def test_se_auto_4_participants():
    ctx = await create_tournament_with_stage(
        participants=4,
        stage_type=TournamentStageTypes.SINGLE_ELIMINATION,
        game_number=1,
        final_game_number=1,
    )
    tid = ctx["tournament_id"]
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    assert len(rounds) == 2
    first_round = min(rounds, key=lambda r: r["round_number"])
    final_round = max(rounds, key=lambda r: r["round_number"])
    assert first_round["status"] == SingleEliminationStageRoundStatuses.ROUND_STARTED

    series_map = await load_series_map(tid)
    semi_ids = first_round["series_ids"]
    assert len(semi_ids) == 2
    # Финальная серия — та, на которую ссылаются обе полуфинальные.
    final_ids = set()
    async with AsyncUnitOfWork() as uow:
        wrappers = await uow.se_series.find_all()
        for wrapper in wrappers:
            if wrapper.series_id in semi_ids and wrapper.next_winner_id:
                target = await uow.se_series.find_one(id=wrapper.next_winner_id)
                if target:
                    final_ids.add(target.series_id)
    assert len(final_ids) == 1
    final_id = final_ids.pop()
    assert series_map[final_id]["status"] == SeriesStatus.NOT_ASSIGNED

    await play_series(tid, semi_ids[0], ctx["creator_id"])
    await assert_series_played(tid, semi_ids[0])
    series_map = await load_series_map(tid)
    # Победитель сразу попал в финал, но матчи ещё не созданы.
    assert series_map[final_id]["gamer1_id"] is not None
    assert series_map[final_id]["gamer2_id"] is None
    assert series_map[final_id]["status"] == SeriesStatus.NOT_ASSIGNED
    assert not series_map[final_id]["matches"]

    await play_series(tid, semi_ids[1], ctx["creator_id"])
    series_map = await load_series_map(tid)
    assert series_map[final_id]["status"] == SeriesStatus.PLAYING
    assert series_map[final_id]["gamer1_id"] is not None
    assert series_map[final_id]["gamer2_id"] is not None
    assert len(series_map[final_id]["matches"]) == 1

    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    statuses = {r["round_number"]: r["status"] for r in rounds}
    assert statuses[1] == SingleEliminationStageRoundStatuses.ROUND_ENDED
    assert statuses[2] == SingleEliminationStageRoundStatuses.ROUND_STARTED

    await play_series(tid, final_id, ctx["creator_id"])
    await assert_series_played(tid, final_id)
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    assert all(
        r["status"] == SingleEliminationStageRoundStatuses.ROUND_ENDED
        for r in rounds
    )
    assert await load_stage_status(ctx["stage_id"]) == TournamentStageStatus.STAGE_ENDED

    async with AsyncUnitOfWork() as uow:
        participants = await uow.stage_participant.find_all(stage_id=ctx["stage_id"])
        statuses = {p.status for p in participants}
        assert StageParticipantStatus.WINNER in statuses
        assert StageParticipantStatus.LOSER in statuses


async def test_se_auto_bye_chain_3_participants():
    ctx = await create_tournament_with_stage(
        participants=3,
        stage_type=TournamentStageTypes.SINGLE_ELIMINATION,
        game_number=1,
        final_game_number=1,
    )
    tid = ctx["tournament_id"]
    series_map = await load_series_map(tid)
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    first_round = min(rounds, key=lambda r: r["round_number"])
    first_series = [series_map[sid] for sid in first_round["series_ids"]]
    playable = [s for s in first_series if s["status"] == SeriesStatus.PLAYING]
    assert len(playable) == 1
    # Bye уже должен был автоматически продвинуться в финал.
    final_wrapper_targets = set()
    async with AsyncUnitOfWork() as uow:
        wrappers = await uow.se_series.find_all()
        by_series = {w.series_id: w for w in wrappers}
        bye = next(
            s for s in first_series if s["status"] == SeriesStatus.WALK_OVER
        )
        target = by_series[bye["id"]].next_winner_id
        target_wrapper = await uow.se_series.find_one(id=target)
        final_series_id = target_wrapper.series_id
    series_map = await load_series_map(tid)
    assert series_map[final_series_id]["gamer1_id"] is not None
    assert series_map[final_series_id]["status"] == SeriesStatus.NOT_ASSIGNED
    await play_series(tid, playable[0]["id"], ctx["creator_id"])
    series_map = await load_series_map(tid)
    assert series_map[final_series_id]["status"] == SeriesStatus.PLAYING
    assert series_map[final_series_id]["gamer2_id"] is not None


async def test_se_auto_bo3_technical_result_and_logs():
    ctx = await create_tournament_with_stage(
        participants=4,
        stage_type=TournamentStageTypes.SINGLE_ELIMINATION,
        game_number=3,
        final_game_number=3,
    )
    tid = ctx["tournament_id"]
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    first_round = min(rounds, key=lambda r: r["round_number"])
    semi_id = first_round["series_ids"][0]
    series = (await load_series_map(tid))[semi_id]
    assert len(series["matches"]) == 3

    # Две победы подряд: серия завершается, третий матч — технический NOT_NECESSARY.
    await play_series(tid, semi_id, ctx["creator_id"])
    series = await assert_series_played(tid, semi_id)
    statuses = sorted(m["status"] for m in series["matches"])
    assert statuses == sorted([
        MatchStatus.CONFIRMED_BY_ORGANIZER,
        MatchStatus.CONFIRMED_BY_ORGANIZER,
        MatchStatus.NOT_NECESSARY,
    ])

    async with AsyncUnitOfWork() as uow:
        logs = await uow.match_score_log_repo.find_all(tournament_id=tid)
        actions = [log.action for log in logs]
        assert MatchScoreLogAction.ORGANIZER_CHANGE.value in actions
        assert MatchScoreLogAction.TECHNICAL.value in actions
        technical_logs = [log for log in logs if log.action == "TECHNICAL"]
        assert technical_logs
        assert technical_logs[0].user_id is None
        assert technical_logs[0].old_status == "INITIAL_ACTIVE"
        assert technical_logs[0].new_status == "NOT_NECESSARY"

        creator = await uow.user_repo.find_one(id=ctx["creator_id"])
        player_id = ctx["participants"][0][0]
        player = await uow.user_repo.find_one(id=player_id)
        service = MatchScoreLogService()
        page = await service.get_logs_paginated(
            uow, tid, creator, page=1, per_page=50,
        )
        assert page["total_count"] >= 3
        assert page["payload"][0].action == "TECHNICAL"
        options = await service.get_match_options(uow, tid, creator)
        assert options
        assert all(option.series_number and option.match_number for option in options)

        try:
            await service.get_logs_paginated(uow, tid, player)
            raise AssertionError("Player must not access score logs")
        except HTTPException as exc:
            assert exc.status_code == 403

        # Администратор сайта (системная роль ADMIN) тоже имеет доступ.
        admin_user_id, _ = await create_user(uow, f"adm_{unique_scenario()}")
        await uow.system_role_repo.add_one({
            "user_id": admin_user_id,
            "role_type": SystemRoleTypes.ADMIN,
        })
        await uow.commit()
        admin = await uow.user_repo.find_one(id=admin_user_id)
        admin_page = await service.get_logs_paginated(
            uow, tid, admin, page=1, per_page=10,
        )
        assert admin_page["total_count"] == page["total_count"]

        # Фильтр по конкретному матчу возвращает только его записи.
        match_id = page["payload"][0].match_id
        filtered = await service.get_logs_paginated(
            uow, tid, creator, page=1, per_page=50, match_id=match_id,
        )
        assert filtered["payload"]
        assert all(item.match_id == match_id for item in filtered["payload"])


async def test_result_change_after_advancement():
    ctx = await create_tournament_with_stage(
        participants=4,
        stage_type=TournamentStageTypes.SINGLE_ELIMINATION,
        game_number=1,
        final_game_number=1,
    )
    tid = ctx["tournament_id"]
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    first_round = min(rounds, key=lambda r: r["round_number"])
    semi_ids = first_round["series_ids"]

    async with AsyncUnitOfWork() as uow:
        wrappers = await uow.se_series.find_all()
        semi_wrapper_0 = next(w for w in wrappers if w.series_id == semi_ids[0])
        final_wrapper = await uow.se_series.find_one(id=semi_wrapper_0.next_winner_id)
        final_id = final_wrapper.series_id

    await play_series(tid, semi_ids[0], ctx["creator_id"])
    await play_series(tid, semi_ids[1], ctx["creator_id"])
    series_map = await load_series_map(tid)
    final_before = series_map[final_id]
    assert final_before["status"] == SeriesStatus.PLAYING
    old_final_gamer1 = final_before["gamer1_id"]
    old_final_match_ids = [m["id"] for m in final_before["matches"]]
    semi_before = series_map[semi_ids[0]]
    old_semi_match = semi_before["matches"][0]

    # Меняем результат полуфинала на противоположный — финал ещё без результатов.
    async with AsyncUnitOfWork() as uow:
        creator = await uow.user_repo.find_one(id=ctx["creator_id"])
        # Узнаём, кто проиграл в первом полуфинале, и делаем его победителем.
        series = await uow.series.get_full_series(SeriesModel.id == semi_ids[0])
        loser_id = (
            series.gamer2_id
            if series.gamer1_score > series.gamer2_score
            else series.gamer1_id
        )
        match = series.matches[0]
        home_score, guest_score = (
            (1, 0) if match.home_player_id == loser_id else (0, 1)
        )
        await MatchResultService().set_match_result(
            tournament_id=tid,
            series_id=semi_ids[0],
            match_id=match.id,
            schema=MatchResultCreateOrUpdateSchemaDto(
                home_score=home_score,
                guest_score=guest_score,
            ),
            uow=uow,
            user=creator,
        )

    series_map = await load_series_map(tid)
    final_after = series_map[final_id]
    assert final_after["status"] == SeriesStatus.PLAYING
    assert final_after["gamer1_id"] != old_final_gamer1 or final_after["gamer2_id"] != old_final_gamer1
    assert [m["id"] for m in final_after["matches"]] != old_final_match_ids
    assert len(final_after["matches"]) == 1

    # Логи: изменение организатором сохранило старый и новый счёт.
    async with AsyncUnitOfWork() as uow:
        logs = await uow.match_score_log_repo.find_all(
            tournament_id=tid,
            action=MatchScoreLogAction.ORGANIZER_CHANGE.value,
        )
        changed_logs = [log for log in logs if log.match_id == old_semi_match["id"]]
        assert len(changed_logs) >= 2
        assert changed_logs[-1].old_home_score is not None

    # Теперь в финале появился результат — менять полуфинал уже нельзя.
    await play_series(tid, final_id, ctx["creator_id"])
    async with AsyncUnitOfWork() as uow:
        creator = await uow.user_repo.find_one(id=ctx["creator_id"])
        series = await uow.series.get_full_series(SeriesModel.id == semi_ids[0])
        match = series.matches[0]
        try:
            await MatchResultService().set_match_result(
                tournament_id=tid,
                series_id=semi_ids[0],
                match_id=match.id,
                schema=MatchResultCreateOrUpdateSchemaDto(
                    home_score=3, guest_score=0,
                ),
                uow=uow,
                user=creator,
            )
            raise AssertionError("Result change must be prohibited")
        except HTTPException as exc:
            assert exc.status_code == 400
            assert "следующих сериях" in exc.detail


async def test_manual_se_unchanged():
    ctx = await create_tournament_with_stage(
        participants=4,
        stage_type=TournamentStageTypes.SINGLE_ELIMINATION,
        mode=RoundSwitchMode.MANUAL,
        game_number=1,
        final_game_number=1,
    )
    tid = ctx["tournament_id"]
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    first_round = min(rounds, key=lambda r: r["round_number"])
    semi_ids = first_round["series_ids"]
    await play_series(tid, semi_ids[0], ctx["creator_id"])
    await play_series(tid, semi_ids[1], ctx["creator_id"])

    series_map = await load_series_map(tid)
    async with AsyncUnitOfWork() as uow:
        wrappers = await uow.se_series.find_all()
        w0 = next(w for w in wrappers if w.series_id == semi_ids[0])
        final_wrapper = await uow.se_series.find_one(id=w0.next_winner_id)
        final_id = final_wrapper.series_id
    assert series_map[final_id]["status"] == SeriesStatus.NOT_ASSIGNED
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    statuses = {r["round_number"]: r["status"] for r in rounds}
    assert statuses[1] == SingleEliminationStageRoundStatuses.ROUND_STARTED
    assert statuses[2] == SingleEliminationStageRoundStatuses.ROUND_NOT_STARTED

    async with AsyncUnitOfWork() as uow:
        creator = await uow.user_repo.find_one(id=ctx["creator_id"])
        await SERoundService().end_round(
            uow, tid, ctx["stage_id"], ctx["nested_stage_id"],
            first_round["id"], creator,
        )
        await uow.commit()
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    statuses = {r["round_number"]: r["status"] for r in rounds}
    assert statuses[1] == SingleEliminationStageRoundStatuses.ROUND_ENDED
    assert statuses[2] == SingleEliminationStageRoundStatuses.WAITING_FOR_START
    series_map = await load_series_map(tid)
    assert series_map[final_id]["status"] == SeriesStatus.NOT_ASSIGNED
    assert series_map[final_id]["gamer1_id"] is None

    async with AsyncUnitOfWork() as uow:
        creator = await uow.user_repo.find_one(id=ctx["creator_id"])
        await SERoundService().start_round(
            uow, tid, ctx["stage_id"], ctx["nested_stage_id"],
            max(rounds, key=lambda r: r["round_number"])["id"], creator,
        )
        await uow.commit()
    series_map = await load_series_map(tid)
    assert series_map[final_id]["status"] == SeriesStatus.PLAYING
    assert series_map[final_id]["gamer1_id"] is not None
    assert series_map[final_id]["gamer2_id"] is not None
    assert len(series_map[final_id]["matches"]) == 1


async def play_de_until_end(ctx, winner_bracket_advantage: bool):
    tid = ctx["tournament_id"]
    for _ in range(200):
        stage_status = await load_stage_status(ctx["stage_id"])
        if stage_status == TournamentStageStatus.STAGE_ENDED:
            return
        series_map = await load_series_map(tid)
        playing = [
            s for s in series_map.values()
            if s["status"] == SeriesStatus.PLAYING
            and any(m["status"] == MatchStatus.INITIAL_ACTIVE for m in s["matches"])
        ]
        assert playing, f"DE stuck with stage {stage_status}"
        # Завершаем идущие серии по очереди; победителя чередуем.
        series = sorted(playing, key=lambda s: (s["number"] or 0))[0]
        await play_series(
            tid, series["id"], ctx["creator_id"],
            winner_is_gamer1=True,
        )
    raise AssertionError("DE did not finish")


async def test_de_auto_4_and_final_advantage():
    ctx = await create_tournament_with_stage(
        participants=4,
        stage_type=TournamentStageTypes.DOUBLE_ELIMINATION,
        game_number=1,
        final_game_number=3,
        winner_bracket_advantage=True,
    )
    tid = ctx["tournament_id"]
    await play_de_until_end(ctx, winner_bracket_advantage=True)
    assert await load_stage_status(ctx["stage_id"]) == TournamentStageStatus.STAGE_ENDED
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    assert all(
        r["status"] == DoubleEliminationStageRoundStatuses.ROUND_ENDED
        for r in rounds
    )
    series_map = await load_series_map(tid)
    # Проверяем, что нет дублирующихся матчей и все серии завершены.
    for series in series_map.values():
        assert series["status"] in (SeriesStatus.PLAYED, SeriesStatus.WALK_OVER)
        match_numbers = [m["match_number"] for m in series["matches"]]
        assert len(match_numbers) == len(set(match_numbers))
    # В суперфинале с форой должен быть технический матч ADVANTAGE.
    advantage_matches = [
        m for series in series_map.values() for m in series["matches"]
        if m["status"] == MatchStatus.ADVANTAGE
    ]
    assert len(advantage_matches) == 1


async def test_de_auto_8():
    ctx = await create_tournament_with_stage(
        participants=8,
        stage_type=TournamentStageTypes.DOUBLE_ELIMINATION,
        game_number=1,
        final_game_number=1,
        winner_bracket_advantage=False,
    )
    await play_de_until_end(ctx, winner_bracket_advantage=False)
    assert await load_stage_status(ctx["stage_id"]) == TournamentStageStatus.STAGE_ENDED
    series_map = await load_series_map(ctx["tournament_id"])
    for series in series_map.values():
        assert series["status"] in (SeriesStatus.PLAYED, SeriesStatus.WALK_OVER)
        assert len(series["matches"]) <= 1


async def test_se_auto_cron_autoconfirm():
    ctx = await create_tournament_with_stage(
        participants=4,
        stage_type=TournamentStageTypes.SINGLE_ELIMINATION,
        game_number=1,
        final_game_number=1,
    )
    tid = ctx["tournament_id"]
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    first_round = min(rounds, key=lambda r: r["round_number"])
    semi_id = first_round["series_ids"][0]
    series_map = await load_series_map(tid)
    match = series_map[semi_id]["matches"][0]
    account_to_user = {
        account_id: user_id for user_id, account_id in ctx["participants"]
    }
    input_user_id = account_to_user[match["home_player_id"]]

    async with AsyncUnitOfWork() as uow:
        input_user = await uow.user_repo.find_one(id=input_user_id)
        await MatchResultService().set_match_result(
            tournament_id=tid,
            series_id=semi_id,
            match_id=match["id"],
            schema=MatchResultCreateOrUpdateSchemaDto(home_score=1, guest_score=0),
            uow=uow,
            user=input_user,
        )

    async with AsyncUnitOfWork() as uow:
        confirmed = await MatchResultService().confirm_match_by_cron(
            uow, match["id"],
        )
        assert confirmed is True
        await uow.commit()
        # Повторный вызов (второй воркер) ничего не делает.
        confirmed_again = await MatchResultService().confirm_match_by_cron(
            uow, match["id"],
        )
        assert confirmed_again is False
        await uow.commit()

    series = await assert_series_played(tid, semi_id)
    assert series["matches"][0]["status"] == MatchStatus.CONFIRMED_BY_CRON
    async with AsyncUnitOfWork() as uow:
        logs = await uow.match_score_log_repo.find_all(
            tournament_id=tid,
            action=MatchScoreLogAction.AUTO_CONFIRM.value,
        )
        assert len(logs) == 1
        assert logs[0].user_id is None
        assert logs[0].user_role == "SYSTEM"


async def test_de_auto_bo3_non_power_of_two():
    ctx = await create_tournament_with_stage(
        participants=5,
        stage_type=TournamentStageTypes.DOUBLE_ELIMINATION,
        game_number=3,
        final_game_number=3,
        winner_bracket_advantage=False,
    )
    await play_de_until_end(ctx, winner_bracket_advantage=False)
    assert await load_stage_status(ctx["stage_id"]) == TournamentStageStatus.STAGE_ENDED
    series_map = await load_series_map(ctx["tournament_id"])
    for series in series_map.values():
        assert series["status"] in (SeriesStatus.PLAYED, SeriesStatus.WALK_OVER)
        numbers = [m["match_number"] for m in series["matches"]]
        assert len(numbers) == len(set(numbers))


async def test_se_auto_simultaneous_semis():
    ctx = await create_tournament_with_stage(
        participants=4,
        stage_type=TournamentStageTypes.SINGLE_ELIMINATION,
        game_number=1,
        final_game_number=1,
    )
    tid = ctx["tournament_id"]
    rounds = await load_stage_rounds(ctx["stage_id"], ctx["stage_type"])
    first_round = min(rounds, key=lambda r: r["round_number"])
    semi_ids = first_round["series_ids"]

    async def confirm_semi(series_id):
        async with AsyncUnitOfWork() as uow:
            creator = await uow.user_repo.find_one(id=ctx["creator_id"])
            series = await uow.series.get_full_series(SeriesModel.id == series_id)
            match = series.matches[0]
            await MatchResultService().set_match_result(
                tournament_id=tid,
                series_id=series_id,
                match_id=match.id,
                schema=MatchResultCreateOrUpdateSchemaDto(
                    home_score=1, guest_score=0,
                ),
                uow=uow,
                user=creator,
            )

    await asyncio.gather(confirm_semi(semi_ids[0]), confirm_semi(semi_ids[1]))

    series_map = await load_series_map(tid)
    assert all(
        series_map[sid]["status"] == SeriesStatus.PLAYED for sid in semi_ids
    )
    async with AsyncUnitOfWork() as uow:
        wrappers = await uow.se_series.find_all()
        semi_wrapper = next(w for w in wrappers if w.series_id == semi_ids[0])
        final_wrapper = await uow.se_series.find_one(id=semi_wrapper.next_winner_id)
        final_id = final_wrapper.series_id
    final = series_map[final_id]
    assert final["status"] == SeriesStatus.PLAYING
    assert final["gamer1_id"] is not None
    assert final["gamer2_id"] is not None
    assert len(final["matches"]) == 1


async def run_all():
    tests = [
        test_se_auto_4_participants,
        test_se_auto_bye_chain_3_participants,
        test_se_auto_bo3_technical_result_and_logs,
        test_result_change_after_advancement,
        test_manual_se_unchanged,
        test_se_auto_cron_autoconfirm,
        test_se_auto_simultaneous_semis,
        test_de_auto_4_and_final_advantage,
        test_de_auto_8,
        test_de_auto_bo3_non_power_of_two,
    ]
    for test in tests:
        print(f"RUN {test.__name__}...", flush=True)
        await test()
        print(f"OK  {test.__name__}", flush=True)


if __name__ == "__main__":
    asyncio.run(run_all())
