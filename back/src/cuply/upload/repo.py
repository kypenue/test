from typing import Optional, List, Iterable

from sqlalchemy import Select, delete, select, update, desc

from backlib.repos import BaseSyncRepo, BaseAsyncRepo
from cuply.upload.models import UploadModel
from cuply.upload.schemas import UploadContentCategory


class UploadSyncRepo(BaseSyncRepo):
    model = UploadModel

    def find_profile_by_owner(self, owner_id: int) -> Optional[UploadModel]:
        stmt = select(self.model).filter_by(
            owner_id=owner_id,
            content_category=UploadContentCategory.PROFILE.value,
        ).where(
            self.model.is_displayable,
        ).order_by(desc("created_at"), desc("id")).limit(1)
        res = self.session.execute(stmt)
        res = res.scalar_one_or_none()
        return res


class UploadAsyncRepo(BaseAsyncRepo):
    model = UploadModel

    async def find_profile_by_owner(self, owner_id: int) -> Optional[UploadModel]:
        stmt = select(self.model).filter_by(
            owner_id=owner_id,
            content_category=UploadContentCategory.PROFILE.value,
        ).where(
            self.model.is_displayable,
        ).order_by(desc("created_at"), desc("id")).limit(1)
        res = await self.session.execute(stmt)
        res = res.scalar_one_or_none()
        return res

    def profile_photos_stmt(self, owner_ids: Iterable[int]) -> Select:
        """
        Последняя показываемая загрузка профильного фото по каждому owner_id.

        Фильтр is_displayable стоит в SQL, а не в Python: если последняя
        загрузка пользователя потерялась в бакете, берём предыдущую рабочую.
        """
        return select(self.model).where(
            self.model.owner_id.in_(list(owner_ids)),
            self.model.content_category == UploadContentCategory.PROFILE.value,
            self.model.is_displayable,
        ).order_by(
            self.model.owner_id, desc("created_at"), desc("id"),
        )

    async def find_profile_photos_by_owners(self, owner_ids: Iterable[int]) -> dict:
        """{owner_id: последняя загрузка} одним запросом на список пользователей."""
        owner_ids = list(owner_ids)
        if not owner_ids:
            return {}
        result = await self.session.execute(self.profile_photos_stmt(owner_ids))
        photos = {}
        for upload in result.scalars().unique().all():
            photos.setdefault(upload.owner_id, upload)
        return photos

    async def mark_unavailable(self, upload_ids: list[int]) -> None:
        if not upload_ids:
            return
        await self.session.execute(
            update(self.model).where(self.model.id.in_(upload_ids)).values(is_available=False)
        )

    async def delete_many(self, upload_ids: list[int]) -> None:
        if not upload_ids:
            return
        await self.session.execute(
            delete(self.model).where(self.model.id.in_(upload_ids))
        )
