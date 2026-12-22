import asyncio
import multiprocessing
import os
import traceback
import datetime as dt
from logging.config import dictConfig

import uvicorn
import sentry_sdk
import telegram
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi_utilities import repeat_every
from sqlalchemy import text
from starlette.requests import Request
from starlette.responses import JSONResponse

from backlib.databases import get_db
from config import ConfigEnv
from constants import API_PREFIX_V1
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.matches.models import MatchModel, MatchStatus, MatchScoreLogAction
from cuply.matches.schemas.matches import SeriesMatchUpdateSchema
from cuply.matches.services.rating import MatchRatingService
from cuply.matches.services.results import MatchResultService
from cuply.matches.services.score_logs import MatchScoreLogService
from cuply.stages.services.auto_progression import StageAutoProgressionService
from cuply.teams.ws import manager
from logs import CuplyLogMiddleware
from logs import cuply_logger
from logs.config import log_config
from routers import all_routers


dictConfig(log_config)

cuply_app = FastAPI()


origins = [
    "*",
]


cuply_app.add_middleware(
    CORSMiddleware,
    allow_origins="*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
cuply_app.add_middleware(
    CuplyLogMiddleware,
)


worker_id = int(os.environ.get("GUNICORN_WORKER_ID", os.getpid() % (multiprocessing.cpu_count() * 2 + 1)))


@cuply_app.exception_handler(Exception)
async def custom_exception_handler(request: Request, exc: Exception):
    cuply_logger.error(f"Unhandled exception: {exc}")
    cuply_logger.error(traceback.format_exc())

    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred."},
    )


@cuply_app.get("/health")
def check_health():
    return {"message": "It is working"}


@cuply_app.get("/db_health")
def check_db():
    session = next(get_db())
    return {"message": session.execute(text("SELECT 1")).scalar_one()}


@cuply_app.on_event("startup")
async def startup():
    asyncio.create_task(manager.start_polling())


@cuply_app.on_event("startup")
@repeat_every(seconds=120, logger=cuply_logger, wait_first=True)
async def lifespan():
    uow = AsyncUnitOfWork()
    match_result_service = MatchResultService()
    match_rating_service = MatchRatingService()
    score_log_service = MatchScoreLogService()
    progression_service = StageAutoProgressionService()
    async with uow:
        matches: list[MatchModel] = await uow.match_repo.find_waiting_matches()
        now = dt.datetime.now(dt.timezone.utc)
        for match in matches:
            cuply_logger.info(f"Time diff: '{now - match.updated_at}', now: '{now}', match_latest_update: {match.updated_at} ")
            if now - match.updated_at > dt.timedelta(minutes=60):
                # Таймер работает в каждом воркере: блокируем строку матча и
                # перепроверяем статус, чтобы не подтвердить один матч дважды.
                await uow.match_repo.lock_by_id(match.id)
                match = await uow.match_repo.find_one(id=match.id)
                if match is None or match.status not in (
                    MatchStatus.WAITING_CONFIRMATION_FROM_HOME_PLAYER,
                    MatchStatus.WAITING_CONFIRMATION_FROM_GUEST_PLAYER,
                ):
                    continue
                if now - match.updated_at <= dt.timedelta(minutes=60):
                    continue
                to_update = SeriesMatchUpdateSchema(status=MatchStatus.CONFIRMED_BY_CRON)
                cuply_logger.info(f"Confirming match '{match.id}'")
                data = to_update.model_dump(exclude_unset=True)
                match_results = await uow.match_result_repo.find_results_in_match(
                    match_id=match.id,
                )
                old_status = match.status
                await uow.match_repo.edit_one(match.id, data)
                if match_results:
                    await match_rating_service.apply_for_match(
                        uow=uow,
                        match_id=match.id,
                        final_status=MatchStatus.CONFIRMED_BY_CRON,
                        home_score=match_results[0].home_score,
                        guest_score=match_results[0].guest_score,
                        was_already_confirmed=False,
                    )
                await score_log_service.log_change(
                    uow,
                    tournament_id=match.tournament_id,
                    stage_id=match.stage_id,
                    series_id=match.series_id,
                    match_id=match.id,
                    user=None,
                    action=MatchScoreLogAction.AUTO_CONFIRM,
                    old_home_score=match_results[0].home_score if match_results else None,
                    old_guest_score=match_results[0].guest_score if match_results else None,
                    new_home_score=match_results[0].home_score if match_results else None,
                    new_guest_score=match_results[0].guest_score if match_results else None,
                    old_status=old_status,
                    new_status=MatchStatus.CONFIRMED_BY_CRON,
                )

                await match_result_service.update_next_matches_status(
                    series_id=match.series_id,
                    current_match=None,
                    uow=uow,
                    commit=False,
                )
                await progression_service.advance_after_series_completion(
                    uow,
                    match.series_id,
                )
                await uow.commit()


if worker_id == 0:
    @cuply_app.on_event("startup")
    @repeat_every(seconds=600, logger=cuply_logger, wait_first=True)
    async def cleanup_websocket_team_messages():
        """
        `websocket_team_messages` — очередь для live-обновлений по
        вебсокету (например, ставки на аукционе), никогда не чистилась
        и росла бесконечно. Это делало каждый тик `start_polling` (раз
        в 0.3с, в каждом из воркеров) всё дороже: полный скан таблицы +
        selectinload deliveries по каждому сообщению — источник CPU/RAM
        пиков при активных турнирах. Держим только последний час,
        `get_not_delivered_messages` в любом случае уже игнорирует всё
        старше 2 минут.
        """
        uow = AsyncUnitOfWork()
        async with uow:
            cutoff = dt.datetime.utcnow() - dt.timedelta(hours=1)
            await uow.websocket_team_message.delete_older_than(cutoff)
            await uow.commit()


if worker_id == 0 and ConfigEnv.TELEGRAM_BOT_TOKEN:
    @cuply_app.on_event("startup")
    @repeat_every(seconds=300, logger=cuply_logger, wait_first=True)
    async def update_telegram_usernames():
        """
        Периодически синхронизирует tg_login пользователей с их актуальным
        username в Telegram.

        ВАЖНО: раньше это был `while True` прямо внутри startup-хука —
        бесконечный цикл, создающий новый TelegramService (а значит новый
        httpx-клиент/SSL-контекст) на каждого пользователя. Если Telegram
        API отвечал медленно, это блокировало event loop воркера на
        неопределённое время, что приводило к WORKER TIMEOUT в gunicorn,
        рестарту воркера и повторению того же зависания по кругу.
        Теперь это одиночный проход по всем пользователям, вызываемый
        каждые 5 минут через @repeat_every, с одним переиспользуемым
        клиентом и явными таймаутами внутри TelegramService.
        """
        from cuply.telegram.services import TelegramService
        from cuply.auth.models import UserModel

        telegram_service = TelegramService()

        uow = AsyncUnitOfWork()
        async with uow:
            users = await uow.user_repo.get_full_users(UserModel.chat_id != None)
            users_data = [
                {'id': user.id, 'tg_login': user.tg_login, 'chat_id': user.chat_id}
                for user in users
            ]

        MAX_CONSECUTIVE_NETWORK_ERRORS = 5
        consecutive_network_errors = 0

        for user in users_data:
            try:
                username = await telegram_service.get_username_by_chat_id(user['chat_id'])
            except telegram.error.BadRequest as ex:
                # В python-telegram-bot BadRequest наследуется от
                # NetworkError, поэтому его нужно ловить раньше сетевых
                # ошибок. «Chat not found» и подобные ответы — это не сбой
                # сети: пропускаем такого пользователя и продолжаем проход,
                # иначе пять невалидных chat_id останавливают всю
                # синхронизацию.
                cuply_logger.warning(
                    f"Cannot load username for user with id={user['id']}: {ex}"
                )
                continue
            except (telegram.error.NetworkError, telegram.error.TimedOut, telegram.error.RetryAfter):
                # NetworkError - родительский класс для TimedOut и для
                # httpx.ReadError/ConnectError и т.п. Раньше более общий
                # except telegram.error.TelegramError стоял ВЫШЕ этого
                # блока и перехватывал все сетевые ошибки первым, из-за
                # чего пауза в 60 секунд никогда не срабатывала: при
                # недоступности Telegram API цикл долбил по всем
                # пользователям подряд без задержки за секунды, вместо
                # одной попытки и паузы перед следующей.
                consecutive_network_errors += 1
                cuply_logger.exception(f"Network error while loading username for user with id={user['id']}")
                if consecutive_network_errors >= MAX_CONSECUTIVE_NETWORK_ERRORS:
                    # Telegram API целиком недоступен - нет смысла идти
                    # по всему оставшемуся списку с паузой в 60с на
                    # каждого (это может растянуться на часы). Прерываем
                    # проход, следующая попытка - через 5 минут на
                    # обычном цикле repeat_every.
                    cuply_logger.error(
                        f"Прервано: {consecutive_network_errors} сетевых ошибок подряд, "
                        f"похоже Telegram API недоступен. Остаток отложен до следующего запуска."
                    )
                    break
                await asyncio.sleep(5)
                continue
            except telegram.error.TelegramError:
                cuply_logger.exception(f"Cannot load username for user with id={user['id']}")
                continue

            consecutive_network_errors = 0

            if username and user['tg_login'] != username:
                uow = AsyncUnitOfWork()
                async with uow:
                    cuply_logger.info(f'Update telegram login from "{user['tg_login']}" to "{username}"')
                    await uow.user_repo.edit_one(user['id'], {
                        'tg_login': username,
                    })
                    await uow.commit()

            await asyncio.sleep(1)


if worker_id == 0 and ConfigEnv.TELEGRAM_GAMES_BOT_TOKEN:
    @cuply_app.on_event("startup")
    async def set_telegram_bot_commands():
        """Регистрирует список команд в синем меню @cuply_bot (значок "/" рядом
        с полем ввода), чтобы /support и другие команды были на виду у пользователя."""
        from telegram import BotCommand
        from cuply.telegram.services import TelegramService

        telegram_service = TelegramService(token=ConfigEnv.TELEGRAM_GAMES_BOT_TOKEN)
        try:
            await telegram_service.bot.set_my_commands([
                BotCommand("start", "Начать / привязать аккаунт"),
                BotCommand("games", "Мои игры"),
                BotCommand("support", "Написать в поддержку"),
                BotCommand("cancel", "Отменить текущее действие"),
            ])
        except telegram.error.TelegramError:
            cuply_logger.exception("Cannot set telegram bot commands")


for router in all_routers:
    cuply_app.include_router(router)
cuply_app.mount(API_PREFIX_V1, cuply_app)


sentry_sdk.init(
    dsn=ConfigEnv.SENTRY_DSN,
    traces_sample_rate=1.0,
)


if __name__ == "__main__":
    uvicorn.run(cuply_app, host="0.0.0.0", port=8001)
