""" Services to interact with users. """
import datetime

from fastapi import HTTPException
from fastapi_users import InvalidPasswordException
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from starlette import status

import constants
from backlib.pagination import AsyncPaginator
from backlib.repo_helpers import raise_not_found_if_none
from config import ConfigEnv
from cuply.auth.email_helpers import send_email_async
from cuply.auth.email_tokens import (
    EmailAction,
    create_email_token,
    find_user_by_email,
    get_cooldown_remaining,
)
from cuply.auth.exceptions import UserWithThatEmailAlreadyExists
from cuply.auth.managers import UserManager
from cuply.auth.models import UserModel
from cuply.auth.username import USERNAME_TAKEN_MESSAGE, validate_username
from cuply.auth.schemas import (
    UserPublicProfileReadSchema,
    UserReadSchema,
    UserUpdateSchema,
    UserUpdatePasswordSchema,
    UserWithRolesReadSchema,
    UserUpdateEmailSchema,
)
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.upload.photo_url import apply_photo_urls, photo_owner_ids, profile_photo_url
from cuply.users.models import SystemUserRoleModel


async def fill_photo_urls(uow: AsyncUnitOfWork, payload):
    """
    Проставить photo_url всем вложенным схемам пользователя одним запросом.

    Нужен сервисам, которые отдают не сам профиль, а композитную схему
    (матч, серия, участники): иначе каждая из них собирала бы id вручную.
    """
    photos = await uow.upload_repo.find_profile_photos_by_owners(
        photo_owner_ids(payload)
    )
    return apply_photo_urls(payload, photos)


class UserService:
    """ Service to interact with users. """
    async def _find_by_identifier(self, uow: AsyncUnitOfWork, identifier: str):
        """Найти пользователя по числовому id или по никнейму.

        /users/{identifier} обслуживает оба публичных адреса профиля:
        /user/{id} и /{nickname}.
        """
        identifier = str(identifier).strip()
        if identifier.isdigit():
            return await uow.user_repo.find_one(id=int(identifier))
        return await uow.user_repo.find_by_username_ci(identifier)

    async def get(self, uow: AsyncUnitOfWork, user_id: str | int, user: UserModel) -> UserReadSchema | UserPublicProfileReadSchema:
        """ Get user by id or nickname. """
        requested_user = await self._find_by_identifier(uow, user_id)
        raise_not_found_if_none(requested_user, user_id)
        if not user or not user.is_verified:
            schema = UserPublicProfileReadSchema.model_validate(requested_user)
        else:
            schema = UserReadSchema.model_validate(requested_user)
        photos = await uow.upload_repo.find_profile_photos_by_owners([schema.id])
        schema.photo_url = profile_photo_url(schema.id, photos.get(schema.id))
        return schema

    async def get_all_users_paginated(
        self,
        uow: AsyncUnitOfWork,
        page: int,
        per_page: int,
        order_by: list[str] | None,
        search: str,
        user: UserModel,
    ):
        sn_exp = func.concat(UserModel.surname, ' ', UserModel.name)
        ns_exp = func.concat(UserModel.name, ' ', UserModel.surname)

        paginator = AsyncPaginator(
            session=uow.session,
            model_class=UserModel,
            schema_class=UserReadSchema,
            page=page,
            per_page=per_page,
            order_by=order_by,
            search=search,
            search_by=['email', 'username', 'surname', 'name', sn_exp, ns_exp],
            query=uow.user_repo.get_full_user_query(sn_exp=sn_exp, ns_exp=ns_exp),
            check_fields=False,
        )
        result = await paginator.get_result()
        # Один запрос к uploads на всю страницу, а не по одному на пользователя.
        photos = await uow.upload_repo.find_profile_photos_by_owners(
            item.id for item in result["payload"]
        )
        apply_photo_urls(result["payload"], photos)
        return result

    async def get_current_user(self, uow: AsyncUnitOfWork, user: UserModel) -> UserWithRolesReadSchema:
        """ Get user by id. """
        requested_user = await uow.user_repo.get_full_user(UserModel.id == user.id)
        system_roles = await uow.system_role_repo.get_full_user_roles(SystemUserRoleModel.user_id == user.id)
        schema = UserWithRolesReadSchema.model_validate(
            requested_user,
            context={"system_roles": [role.role_type for role in system_roles]},
        )
        photos = await uow.upload_repo.find_profile_photos_by_owners([schema.id])
        schema.photo_url = profile_photo_url(schema.id, photos.get(schema.id))
        return schema

    async def update(
        self,
        uow: AsyncUnitOfWork,
        user_id: int,
        schema: UserUpdateSchema,
        user: UserModel,
    ) -> UserReadSchema:
        """ Update user by id. """
        if user_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=constants.NOT_ENOUGH_PERMISSIONS_MSG,
            )

        data = schema.model_dump(exclude_unset=True)

        user = await uow.user_repo.find_one(id=user_id)
        raise_not_found_if_none(user, user_id)

        new_username = data.get("username")
        if new_username is not None:
            try:
                new_username = validate_username(new_username)
            except ValueError as error:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=str(error),
                )
            data["username"] = new_username

        if new_username is not None and new_username != user.username:
            # Уникальность без учёта регистра: Test и test — один никнейм.
            existing_user = await uow.user_repo.find_by_username_ci(new_username)
            if existing_user is not None and existing_user.id != user_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=USERNAME_TAKEN_MESSAGE,
                )

            changed_at = user.username_changed_at
            if changed_at is not None:
                if changed_at.tzinfo is None:
                    changed_at = changed_at.replace(tzinfo=datetime.timezone.utc)
                elapsed = datetime.datetime.now(datetime.timezone.utc) - changed_at
                if elapsed < datetime.timedelta(minutes=15):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Никнейм можно менять раз в 15 минут",
                    )
            data["username_changed_at"] = datetime.datetime.now(datetime.timezone.utc)

        if not data:
            return UserReadSchema.model_validate(user)

        try:
            await uow.user_repo.edit_one(user_id, data)
        except IntegrityError:
            await uow.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=USERNAME_TAKEN_MESSAGE,
            )

        user = await uow.user_repo.find_one(id=user_id)

        await uow.commit()

        return UserReadSchema.model_validate(user)

    async def update_password(
        self,
        uow: AsyncUnitOfWork,
        user_id: int,
        schema: UserUpdatePasswordSchema,
        user_manager: UserManager,
        user: UserModel,
    ) -> UserReadSchema:
        """ Update user password. """
        if user_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=constants.NOT_ENOUGH_PERMISSIONS_MSG,
            )

        if schema.new_password == schema.old_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Passwords are the same",
            )

        is_same, hash_pass = await user_manager.verify_password_custom(schema.old_password, user.hashed_password)
        if not is_same:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Old password is wrong",
            )

        try:
            await user_manager.validate_password(password=schema.new_password, user=user)
        except InvalidPasswordException as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=e.reason,
            )

        data = {"hashed_password": await user_manager.hash_password_custom(schema.new_password)}

        item_id = await uow.user_repo.edit_one(user.id, data)
        raise_not_found_if_none(item_id, user.id)

        user = await uow.user_repo.find_one(id=user.id)

        await uow.commit()

        return UserReadSchema.model_validate(user)

    async def update_email(
        self,
        uow: AsyncUnitOfWork,
        schema: UserUpdateEmailSchema,
        user: UserModel,
    ) :
        """ Change user email. """
        email = str(schema.email).strip()
        current_user = user

        if email.lower() == (current_user.email or "").strip().lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Нельзя использовать текущий email",
            )

        existing_user = await find_user_by_email(uow, email)
        if existing_user is not None and existing_user.id != current_user.id:
            raise UserWithThatEmailAlreadyExists()

        remaining = await get_cooldown_remaining(
            uow,
            current_user.id,
            EmailAction.EMAIL_CHANGE,
        )
        if remaining > 0:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Повторно отправить письмо можно через {remaining} сек.",
            )

        token = await create_email_token(
            uow,
            current_user.id,
            EmailAction.EMAIL_CHANGE,
            new_email=email,
        )

        await send_email_async(
            subject="CUPLY - подтверждение нового email",
            email_to=email,
            body={
                "name": current_user.name,
                "app_url": ConfigEnv.APP_URL,
                "token": token,
            },
            template_name="change_email.html",
        )

        await uow.commit()
