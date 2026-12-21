from sqlalchemy import desc, select, update

from backlib.repos import BaseAsyncRepo
from cuply.auth.models import EmailActionTokenModel


class EmailActionTokenAsyncRepo(BaseAsyncRepo):
    model = EmailActionTokenModel

    async def find_by_hash(self, token_hash: str) -> EmailActionTokenModel | None:
        result = await self.session.execute(
            select(EmailActionTokenModel).where(
                EmailActionTokenModel.token_hash == token_hash,
            )
        )
        return result.unique().scalar_one_or_none()

    async def find_latest_for_user_action(
        self,
        user_id: int,
        action: str,
    ) -> EmailActionTokenModel | None:
        result = await self.session.execute(
            select(EmailActionTokenModel)
            .where(
                EmailActionTokenModel.user_id == user_id,
                EmailActionTokenModel.action == action,
            )
            .order_by(
                desc(EmailActionTokenModel.created_at),
                desc(EmailActionTokenModel.id),
            )
            .limit(1)
        )
        return result.unique().scalar_one_or_none()

    async def invalidate_unused(
        self,
        user_id: int,
        action: str,
        used_at,
    ) -> None:
        await self.session.execute(
            update(EmailActionTokenModel)
            .where(
                EmailActionTokenModel.user_id == user_id,
                EmailActionTokenModel.action == action,
                EmailActionTokenModel.used_at.is_(None),
            )
            .values(used_at=used_at)
        )
