"""Routers for interaction with Telegram."""
from fastapi import Depends, APIRouter, BackgroundTasks
from starlette import status
from starlette.requests import Request
from starlette.responses import Response

import config
import constants
from cuply.auth.base_config import current_active_user
from cuply.auth.models import UserModel
from cuply.dependencies import UOWDepAsync
from cuply.series.services.series import SeriesService
from cuply.telegram.exceptions import (
    TokenNotFoundError,
    AnotherUsernameError,
    TokenAlreadyUsedError,
    TokenExpiredError,
    UserNotFoundError, UserWithThisAccountAlreadyExists,
)
from cuply.telegram.schemas import UserSetTelegramLoginSchema
from cuply.telegram.services import (
    TelegramTokenVerifierService,
    TelegramService,
    TelegramCommandHandlerService
)
from logs import cuply_logger

router = APIRouter(
    prefix="/telegram",
    tags=["Telegram"],
)

# Константа для кнопки "Мои игры"
BUTTON_MY_GAMES = "Мои игры"


@router.post("/create-verification-code")
async def create_verification_code(
        schema: UserSetTelegramLoginSchema,
        uow: UOWDepAsync,
        user: UserModel = Depends(current_active_user),
):
    """Endpoint to get verification code for a given user."""
    verification_service = TelegramTokenVerifierService()

    async with uow:
        result = await verification_service.create_verification_code(uow, schema, user)
    return result


async def _extract_message_data(request: Request, telegram_service: TelegramService):
    """Достаёт chat_id/username/text из вебхук-запроса Telegram. Возвращает None, если сообщение не годится."""
    data = await request.json()
    cuply_logger.info(data)

    try:
        message_data = data["message"]

        chat_id = message_data["chat"]["id"]
        username = message_data["from"].get("username")
        message = message_data.get("text")

        chat_type = message_data["chat"].get("type")
        if chat_type in ["group", "supergroup"]:
            return None

        if not username:
            await telegram_service.send_message(
                chat_id=chat_id,
                message="Не удалось определить ваш Telegram username. Пожалуйста, убедитесь, что он указан в настройках."
            )
            return None
    except KeyError:
        return None

    return chat_id, username, message


async def _handle_telegram_errors(coro, telegram_service: TelegramService, chat_id: int, username: str):
    """Единая обработка ошибок для обоих вебхуков."""
    try:
        await coro
    except UserNotFoundError:
        cuply_logger.info(f"User '{username}' not found by Telegram")
        await telegram_service.send_message(
            chat_id=chat_id,
            message="Пользователь не найден. Пожалуйста, свяжите ваш аккаунт."
        )
    except TokenNotFoundError:
        await telegram_service.send_message(
            chat_id=chat_id,
            message=constants.TG_TOKEN_NOT_FOUND_MSG,
        )
    except AnotherUsernameError as ex:
        feedback = constants.TG_ANOTHER_USERNAME_SPECIFIED_MSG.format(
            specified=ex.specified_username,
            received=ex.receiver_username,
        )
        await telegram_service.send_message(
            chat_id=chat_id,
            message=feedback
        )
    except TokenAlreadyUsedError:
        await telegram_service.send_message(
            chat_id=chat_id,
            message=constants.TG_TOKEN_ALREADY_USED_MSG,
        )
    except TokenExpiredError:
        await telegram_service.send_message(
            chat_id=chat_id,
            message=constants.TG_TOKEN_EXPIRED_MSG,
        )
    except UserWithThisAccountAlreadyExists:
        await telegram_service.send_message(
            chat_id=chat_id,
            message=constants.TG_USER_ALREADY_EXISTS_MSG,
        )
    except Exception:
        cuply_logger.exception("Unexpected error when processing Telegram message")
        try:
            await telegram_service.send_message(
                chat_id=chat_id,
                message="Произошла ошибка при обработке вашего запроса."
            )
        except Exception:
            cuply_logger.exception("Unexpected error when sending error message to Telegram")


@router.post("/webhook/{tg_auth_token}")
async def webhook(
        tg_auth_token: str,
        request: Request,
        uow: UOWDepAsync,
        background_tasks: BackgroundTasks,
):
    """Вебхук бота верификации (@cuply_support_bot): /start TOKEN для привязки аккаунта,
    а также команда /support для отправки заявки в поддержку прямо из бота."""
    telegram_service = TelegramService(token=config.ConfigEnv.TELEGRAM_BOT_TOKEN)
    verification_service = TelegramTokenVerifierService()

    command_handler_service = TelegramCommandHandlerService(
        verifier_service=verification_service,
        telegram_service=telegram_service,
        series_service=SeriesService(),
    )

    if tg_auth_token != config.ConfigEnv.TELEGRAM_AUTH_TOKEN:
        return Response(status_code=status.HTTP_200_OK)

    extracted = await _extract_message_data(request, telegram_service)
    if extracted is None:
        return Response(status_code=status.HTTP_200_OK)

    chat_id, username, message = extracted
    message = message or ""

    async def process():
        async with uow:
            if message == "/cancel":
                await command_handler_service.handle_support_cancel_command(uow, chat_id=chat_id)
                return

            if message == "/support":
                await command_handler_service.handle_support_command(uow, chat_id=chat_id)
                return

            # Если у чата есть активная форма заявки — любое следующее сообщение
            # трактуем как ответ на текущий шаг формы, а не как обычную команду.
            handled = await command_handler_service.handle_support_message(
                uow,
                background_tasks=background_tasks,
                chat_id=chat_id,
                username=username,
                text=message,
            )
            if handled:
                return

            if message.startswith("/start "):
                token = message.split(" ")[1]
                await command_handler_service.handle_verification_start_command(
                    uow, token=token, username=username, chat_id=chat_id,
                )
            elif message == "/start":
                await command_handler_service.handle_welcome_start_command(
                    uow, username=username, chat_id=chat_id,
                )

    await _handle_telegram_errors(process(), telegram_service, chat_id, username)

    return Response(status_code=status.HTTP_200_OK)


@router.post("/games-webhook/{tg_auth_token}")
async def games_webhook(
        tg_auth_token: str,
        request: Request,
        uow: UOWDepAsync,
):
    """Вебхук бота игр/турниров (@cuply_bot): приветствие, /games и кнопка 'Мои игры'."""
    telegram_service = TelegramService(
        token=config.ConfigEnv.TELEGRAM_GAMES_BOT_TOKEN or config.ConfigEnv.TELEGRAM_BOT_TOKEN
    )
    verification_service = TelegramTokenVerifierService()

    command_handler_service = TelegramCommandHandlerService(
        verifier_service=verification_service,
        telegram_service=telegram_service,
        series_service=SeriesService(),
    )

    if tg_auth_token != config.ConfigEnv.TELEGRAM_GAMES_AUTH_TOKEN:
        return Response(status_code=status.HTTP_200_OK)

    extracted = await _extract_message_data(request, telegram_service)
    if extracted is None:
        return Response(status_code=status.HTTP_200_OK)

    chat_id, username, message = extracted

    async def process():
        async with uow:
            if message == "/start":
                await command_handler_service.handle_welcome_start_command(
                    uow, username=username, chat_id=chat_id,
                )
            elif message == "/games" or message == BUTTON_MY_GAMES:
                await command_handler_service.handle_games_command(
                    uow, username=username, chat_id=chat_id,
                )

    await _handle_telegram_errors(process(), telegram_service, chat_id, username)

    return Response(status_code=status.HTTP_200_OK)
