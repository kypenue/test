from fastapi import APIRouter, Body, Depends, HTTPException, Request
from fastapi_users import InvalidPasswordException
from fastapi_users import exceptions as fastapi_users_exceptions
from pydantic import EmailStr
from starlette import status
from starlette.responses import JSONResponse, Response

from config import ConfigEnv
from cuply.auth.base_config import auth_backend, current_user_not_checked, fastapi_users
from cuply.auth.email_helpers import send_email_background
from cuply.auth.email_tokens import (
    EmailAction,
    create_email_token,
    find_user_by_email,
    get_cooldown_remaining,
    get_valid_email_token,
    looks_like_legacy_jwt,
    mark_token_used,
)
from cuply.auth.exceptions import UserWithThatEmailAlreadyExists
from cuply.auth.managers import UserManager, get_user_manager
from cuply.auth.models import UserModel
from cuply.auth.schemas import (
    UserReadSchema,
    UserCreateSchema,
    UserUpdateEmailSchema,
)
from cuply.dependencies import UOWDepAsync
from cuply.users.services.users import UserService
from logs import cuply_logger

router = APIRouter(
    tags=["Auth"],
    prefix="/auth",
)

router.include_router(
    fastapi_users.get_auth_router(auth_backend),
    prefix="/jwt",
    tags=["Auth"],
)
router.include_router(
    fastapi_users.get_register_router(UserReadSchema, UserCreateSchema),
    tags=["Auth"],
)

VERIFY_BAD_TOKEN = "VERIFY_USER_BAD_TOKEN"
VERIFY_ALREADY_VERIFIED = "VERIFY_USER_ALREADY_VERIFIED"
RESET_PASSWORD_BAD_TOKEN = "RESET_PASSWORD_BAD_TOKEN"
RESET_PASSWORD_INVALID_PASSWORD = "RESET_PASSWORD_INVALID_PASSWORD"
UPDATE_USER_EMAIL_ALREADY_EXISTS = "UPDATE_USER_EMAIL_ALREADY_EXISTS"


@router.post(
    "/request-verify-token",
    status_code=status.HTTP_202_ACCEPTED,
)
async def request_verify_token(
    uow: UOWDepAsync,
    email: EmailStr = Body(..., embed=True),
):
    async with uow:
        user = await find_user_by_email(uow, str(email))
        if user is None or not user.is_active or user.is_verified:
            return None
        if await get_cooldown_remaining(
            uow, user.id, EmailAction.VERIFY
        ) > 0:
            return None

        token = await create_email_token(uow, user.id, EmailAction.VERIFY)
        user_email = user.email
        user_name = user.name
        await uow.commit()

    send_email_background(
        subject="CUPLY - подтверждение почты",
        email_to=user_email,
        body={
            "name": user_name,
            "app_url": ConfigEnv.APP_URL,
            "token": token,
        },
        template_name="verify_email.html",
    )
    return None


@router.post(
    "/verify",
    response_model=UserReadSchema,
)
async def verify(
    request: Request,
    uow: UOWDepAsync,
    token: str = Body(..., embed=True),
    user_manager: UserManager = Depends(get_user_manager),
):
    # Совместимость со старыми JWT-ссылками, отправленными до перехода
    # на короткие одноразовые токены.
    if looks_like_legacy_jwt(token):
        try:
            user = await user_manager.verify(token, request)
            return UserReadSchema.model_validate(user)
        except fastapi_users_exceptions.UserAlreadyVerified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=VERIFY_ALREADY_VERIFIED,
            )
        except (
            fastapi_users_exceptions.InvalidVerifyToken,
            fastapi_users_exceptions.UserNotExists,
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=VERIFY_BAD_TOKEN,
            )

    async with uow:
        row = await get_valid_email_token(
            uow,
            token,
            {EmailAction.VERIFY, EmailAction.EMAIL_CHANGE},
        )
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=VERIFY_BAD_TOKEN,
            )

        user = await uow.user_repo.find_one(id=row.user_id)
        if user is None or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=VERIFY_BAD_TOKEN,
            )

        if row.action == EmailAction.VERIFY:
            if user.is_verified:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=VERIFY_ALREADY_VERIFIED,
                )
            await uow.user_repo.edit_one(user.id, {"is_verified": True})
        else:
            if not row.new_email:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=VERIFY_BAD_TOKEN,
                )
            existing_user = await find_user_by_email(uow, row.new_email)
            if existing_user is not None and existing_user.id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=UPDATE_USER_EMAIL_ALREADY_EXISTS,
                )
            await uow.user_repo.edit_one(
                user.id,
                {
                    "email": row.new_email,
                    "is_verified": True,
                },
            )

        await mark_token_used(uow, row)
        await uow.commit()
        await uow.session.refresh(user)
        return UserReadSchema.model_validate(user)


@router.post(
    "/forgot-password",
    status_code=status.HTTP_202_ACCEPTED,
)
async def forgot_password(
    uow: UOWDepAsync,
    email: EmailStr = Body(..., embed=True),
):
    async with uow:
        user = await find_user_by_email(uow, str(email))
        if user is None or not user.is_active:
            return None
        if await get_cooldown_remaining(
            uow, user.id, EmailAction.PASSWORD_RESET
        ) > 0:
            return None

        token = await create_email_token(
            uow,
            user.id,
            EmailAction.PASSWORD_RESET,
        )
        user_email = user.email
        user_name = user.name
        await uow.commit()

    send_email_background(
        subject="CUPLY - сброс пароля",
        email_to=user_email,
        body={
            "name": user_name,
            "app_url": ConfigEnv.APP_URL,
            "token": token,
        },
        template_name="forgot_password.html",
    )
    return None


@router.post("/reset-password")
async def reset_password(
    request: Request,
    uow: UOWDepAsync,
    token: str = Body(...),
    password: str = Body(...),
    user_manager: UserManager = Depends(get_user_manager),
):
    # Совместимость со старыми JWT-ссылками сброса пароля.
    if looks_like_legacy_jwt(token):
        try:
            await user_manager.reset_password(token, password, request)
            return None
        except (
            fastapi_users_exceptions.InvalidResetPasswordToken,
            fastapi_users_exceptions.UserNotExists,
            fastapi_users_exceptions.UserInactive,
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=RESET_PASSWORD_BAD_TOKEN,
            )
        except InvalidPasswordException as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": RESET_PASSWORD_INVALID_PASSWORD,
                    "reason": e.reason,
                },
            )

    async with uow:
        row = await get_valid_email_token(
            uow,
            token,
            {EmailAction.PASSWORD_RESET},
        )
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=RESET_PASSWORD_BAD_TOKEN,
            )

        user = await uow.user_repo.find_one(id=row.user_id)
        if user is None or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=RESET_PASSWORD_BAD_TOKEN,
            )

        try:
            await user_manager.validate_password(password, user)
        except InvalidPasswordException as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": RESET_PASSWORD_INVALID_PASSWORD,
                    "reason": e.reason,
                },
            )

        new_password_hash = await user_manager.hash_password_custom(password)
        await uow.user_repo.edit_one(
            user.id,
            {"hashed_password": new_password_hash},
        )
        await mark_token_used(uow, row)
        await uow.commit()
    return None


user_service = UserService()


@router.post("/change-email")
async def change_email(
    user_email_schema: UserUpdateEmailSchema,
    uow: UOWDepAsync,
    user: UserModel = Depends(current_user_not_checked),
):
    """ Change user email. """
    try:
        async with uow:
            await user_service.update_email(uow, user_email_schema, user)
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    except HTTPException:
        raise
    except UserWithThatEmailAlreadyExists:
        err_type = "user_with_that_email_already_exists"
        err_msg = "Пользователь с указанной почтой уже существует."
    except Exception:
        cuply_logger.exception("Failed to change email")
        err_type = None
        err_msg = "Не удалось изменить email. Попробуйте позже."

    return JSONResponse(
        content={"detail": {"type": err_type, "msg": err_msg}},
        status_code=status.HTTP_400_BAD_REQUEST,
    )
