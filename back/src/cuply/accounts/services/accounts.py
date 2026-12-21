""" Services to interact with accounts. """
from fastapi import HTTPException
from sqlalchemy import desc, asc, select
from sqlalchemy.orm import joinedload
from starlette import status

import constants
from backlib.pagination import AsyncPaginator, calculate_total_pages
from backlib.repo_helpers import raise_not_found_if_none
from cuply.accounts.exceptions import AccountInTournamentCannotBeChanged
from cuply.accounts.filters import AccountFilter
from cuply.accounts.models import AccountModel
from cuply.accounts.schemas import AccountRatingReadSchema
from cuply.upload.photo_url import profile_photo_url
from cuply.accounts.schemas import (
    AccountReadSchema,
    AccountCreateSchema,
    AccountUpdateSchema,
)
from cuply.auth.models import UserModel
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.games.models import GameModel
from cuply.stages.models import StageParticipantStatus


class AccountPermissionService:
    """ Service to check user account permissions. """

    def check_ownership(self, account: AccountModel, user: UserModel) -> bool:
        """ Check if user is owner of account. """
        return account.user_id == user.id

    def check_update(self, account: AccountModel, user: UserModel):
        """ Check if user can update account. """
        if not self.check_ownership(account, user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=constants.NOT_ENOUGH_PERMISSIONS_MSG,
            )

    def check_delete(self, account: AccountModel, user: UserModel):
        """ Check if user can delete account. """
        if not self.check_ownership(account, user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=constants.NOT_ENOUGH_PERMISSIONS_MSG,
            )


class AccountService:
    """ Service to interact with accounts. """

    async def get(self, uow: AsyncUnitOfWork, account_id: int) -> AccountReadSchema:
        """ Get account by id. """
        account = await uow.account_repo.get_full_account(AccountModel.id == account_id)
        raise_not_found_if_none(account, account_id)
        return AccountReadSchema.model_validate(account)

    async def get_all_paginated(
            self,
            uow: AsyncUnitOfWork,
            page: int,
            per_page: int,
            order_by: list[str] | None,
            search: str,
            filter_instance: AccountFilter,
    ) -> dict:
        """ Get all accounts paginated. Excludes one-off LAN guest profiles:
        those are scoped to the tournament they were created for and should
        never surface in the general "search for a real account" flow. """
        paginator = AsyncPaginator(
            session=uow.session,
            model_class=AccountModel,
            schema_class=AccountReadSchema,
            page=page,
            per_page=per_page,
            order_by=order_by,
            search=search,
            search_by=["login"],
            filter_instance=filter_instance,
            query=uow.account_repo.get_full_account_query().join(UserModel, AccountModel.user_id == UserModel.id).filter(
                UserModel.is_guest.is_(False),
            ),
        )
        return await paginator.get_result()

    async def get_my_paginated(
            self,
            uow: AsyncUnitOfWork,
            user: UserModel,
            page: int,
            per_page: int,
            order_by: list[str] | None,
            search: str,
            filter_instance: AccountFilter,
    ) -> dict:
        """ Get all accounts paginated. """
        paginator = AsyncPaginator(
            session=uow.session,
            model_class=AccountModel,
            schema_class=AccountReadSchema,
            page=page,
            per_page=per_page,
            order_by=order_by,
            search=search,
            search_by=["login"],
            filter_instance=filter_instance,
            query=uow.account_repo.get_full_account_query(AccountModel.user_id == user.id),
        )
        return await paginator.get_result()

    async def create(
            self,
            uow: AsyncUnitOfWork,
            schema: AccountCreateSchema,
            user: UserModel,
    ) -> AccountReadSchema:
        """ Create new account. """
        data = schema.model_dump()
        data["user_id"] = user.id

        # Сериализуем создание в рамках пользователя: иначе два одновременных
        # запроса могут оба пройти проверки лимита/дубликата.
        await uow.session.execute(
            select(UserModel.id).where(UserModel.id == user.id).with_for_update(),
        )

        accounts_count = await uow.account_repo.count_by_user(user.id)
        if accounts_count >= constants.ACCOUNT_LIMIT_PER_USER:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=constants.ACCOUNT_LIMIT_REACHED_MSG,
            )

        game = await uow.game_repo.find_one(id=data["game_id"])
        raise_not_found_if_none(game, data["game_id"])

        platform = await uow.platform_repo.find_one(id=data["platform_id"])
        raise_not_found_if_none(platform, data["platform_id"])

        duplicate_id = await uow.account_repo.find_duplicate_id(
            user_id=user.id,
            game_id=data["game_id"],
            platform_id=data["platform_id"],
            login=data["login"],
        )
        if duplicate_id is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=constants.ACCOUNT_DUPLICATE_MSG,
            )

        account_id = await uow.account_repo.add_one(data)
        account = await uow.account_repo.get_full_account(AccountModel.id == account_id)

        await uow.commit()

        return AccountReadSchema.model_validate(account)

    async def update(
            self,
            uow: AsyncUnitOfWork,
            account_id: int,
            schema: AccountUpdateSchema,
            user: UserModel,
    ) -> AccountReadSchema:
        """ Update account by id. """
        data = schema.model_dump(exclude_none=True)

        account = await uow.account_repo.find_one(id=account_id)
        if account is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=constants.ACCOUNT_NOT_FOUND_MSG,
            )

        AccountPermissionService().check_update(account, user)

        # Блокируем пользователя, чтобы параллельные изменения не создали дубликат.
        await uow.session.execute(
            select(UserModel.id).where(UserModel.id == user.id).with_for_update(),
        )

        stage_participants = await uow.stage_participant.find_all(
            account_id=account_id,
            status=StageParticipantStatus.PLAYING,
        )
        if len(stage_participants) > 0:
            raise AccountInTournamentCannotBeChanged(
                "Аккаунт, участвующий в турнире, не может быть изменён",
            )

        if "game_id" in data:
            game = await uow.game_repo.find_one(id=data["game_id"])
            raise_not_found_if_none(game, data["game_id"])

        if "platform_id" in data:
            platform = await uow.platform_repo.find_one(id=data["platform_id"])
            raise_not_found_if_none(platform, data["platform_id"])

        if "game_id" in data or "platform_id" in data or "login" in data:
            duplicate_id = await uow.account_repo.find_duplicate_id(
                user_id=user.id,
                game_id=data.get("game_id", account.game_id),
                platform_id=data.get("platform_id", account.platform_id),
                login=data.get("login", account.login),
                exclude_id=account_id,
            )
            if duplicate_id is not None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=constants.ACCOUNT_DUPLICATE_MSG,
                )

        if data:
            await uow.account_repo.edit_one(account_id, data)
        account = await uow.account_repo.get_full_account(AccountModel.id == account_id)

        await uow.commit()

        return AccountReadSchema.model_validate(account)

    async def delete(
            self,
            uow: AsyncUnitOfWork,
            account_id: int,
            user: UserModel,
    ):
        """ Delete account by id. """
        account = await uow.account_repo.find_one(id=account_id)
        if account is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=constants.ACCOUNT_NOT_FOUND_MSG,
            )

        AccountPermissionService().check_delete(account, user)

        if await uow.account_repo.is_used_anywhere(account_id):
            raise AccountInTournamentCannotBeChanged(
                constants.ACCOUNT_USED_MSG,
            )

        await uow.account_repo.delete_one(account_id)
        await uow.commit()

    async def get_rating_leaderboard(
            self,
            uow,
            filter_instance: AccountFilter,
            page: int,
            per_page: int,
            order_by: list[str] | None,
            search: str,
    ) -> dict:

        base_query = uow.account_repo.get_leaderboard_query().options(
            joinedload(AccountModel.game)
        )

        if filter_instance.game_id:
            base_query = base_query.order_by(
                desc(AccountModel.rating),
                asc(AccountModel.login),
                asc(AccountModel.id),
            )
        else:
            base_query = base_query.join(GameModel, AccountModel.game).order_by(
                asc(GameModel.name),
                desc(AccountModel.rating),
                asc(AccountModel.login),
                asc(AccountModel.id),
            )

        paginator = AsyncPaginator(
            session=uow.session,
            model_class=AccountModel,
            schema_class=None,  # отключаем автоконвертацию
            page=page,
            per_page=per_page,
            order_by=order_by,
            search=search,
            search_by=[],
            filter_instance=filter_instance,
            query=base_query,
        )

        await paginator.filter()
        await paginator.search()
        await paginator.order()

        total_count = await paginator.get_total_count()
        await paginator.paginate()

        raw_rows = (await uow.session.execute(paginator.query)).unique().all()

        new_items = []
        position_start = (page - 1) * per_page + 1
        user_ids = {
            row[0].user_id
            for row in raw_rows
            if row[0].user_id is not None
        }
        photos = await uow.upload_repo.find_profile_photos_by_owners(user_ids)

        for idx, row in enumerate(raw_rows):
            account = row[0]
            games_count = row[1]
            user = account.user

            item_schema = AccountRatingReadSchema(
                position=position_start + idx,
                rating=round(account.rating, 2),
                login=account.login,
                username=user.username if user else "",
                photo_url=profile_photo_url(user.id, photos.get(user.id)) if user else None,
                games_count=games_count,
                game_name=account.game.name if account.game else None
            )
            new_items.append(item_schema)

        return {
            "page": page,
            "per_page": per_page,
            "total_pages": calculate_total_pages(total_count, per_page),
            "total_count": total_count,
            "payload": [item.model_dump() for item in new_items],
        }
