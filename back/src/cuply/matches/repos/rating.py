from uuid import UUID

from sqlalchemy import select

from backlib.repos import BaseAsyncRepo
from cuply.matches.models import MatchRatingChangeModel


class MatchRatingChangeAsyncRepo(BaseAsyncRepo):
    model = MatchRatingChangeModel

    async def find_by_match(self, match_id: UUID) -> list[MatchRatingChangeModel]:
        stmt = (
            select(MatchRatingChangeModel)
            .where(MatchRatingChangeModel.match_id == match_id)
            .order_by(MatchRatingChangeModel.account_id)
        )
        res = await self.session.execute(stmt)
        return list(res.scalars().all())
