from typing import Optional, List
from uuid import UUID

from fastapi import Depends, APIRouter
from fastapi.params import Query
from fastapi_filter import FilterDepends

from cuply.auth.base_config import current_user, current_active_user_optional
from cuply.auth.models import UserModel
from cuply.dependencies import MatchIdDep, SeriesIdDep, UOWDepAsync
from cuply.matches.filters.complaints import MathComplaintModelFilter
from cuply.matches.schemas.complaints import (
    MatchComplaintReadSchema,
    MatchComplaintUpdateSchema,
    MatchComplaintCreateSchemaDto,
)
from cuply.matches.schemas.results import (
    MatchResultReadSchema,
    MatchResultCreateOrUpdateSchemaDto,
)
from cuply.matches.schemas.matches import SeriesMatchReadSchema
from cuply.matches.services.complaints import MatchComplaintService
from cuply.matches.services.results import MatchResultService
from cuply.matches.services.matches import MatchService
from cuply.matches.services.score_logs import MatchScoreLogService
from cuply.matches.schemas.score_logs import (
    MatchScoreLogMatchOptionSchema,
    MatchScoreLogReadSchema,
)


router = APIRouter(
    prefix="/tournaments",
    tags=["Matches"],
)


match_service = MatchService()
match_result_service = MatchResultService()
match_complaint_service = MatchComplaintService()
match_score_log_service = MatchScoreLogService()


@router.get("/{tournament_id}/series/{series_id}/matches")
async def get_matches(
    tournament_id: int,
    series_id: SeriesIdDep,
    uow: UOWDepAsync,
    page: int = Query(1, ge=0),
    per_page: int = Query(100, ge=0),
    order_by: Optional[List[str]] = Query(None),
    search: str = Query(None),
    user: UserModel | None = Depends(current_active_user_optional),
):
    async with uow:
        result = await match_service.get_matches(
            tournament_id=tournament_id,
            series_id=series_id,
            uow=uow,
            page=page,
            per_page=per_page,
            order_by=order_by,
            search=search,
            user=user,
        )
    return result


@router.get(
    path="/{tournament_id}/series/{series_id}/matches/{match_id}",
    response_model=SeriesMatchReadSchema,
)
async def get_match(
    tournament_id: int,
    series_id: SeriesIdDep,
    match_id: MatchIdDep,
    uow: UOWDepAsync,
    user: UserModel | None = Depends(current_active_user_optional),
):
    async with uow:
        result = await match_service.get_match(
            tournament_id=tournament_id,
            series_id=series_id,
            match_id=match_id,
            uow=uow,
            user=user,
        )
    return result


@router.post(
    path="/{tournament_id}/series/{series_id}/matches/{match_id}/match-results",
    response_model=MatchResultReadSchema,
)
async def set_match_result(
    tournament_id: int,
    series_id: SeriesIdDep,
    match_id: MatchIdDep,
    schema: MatchResultCreateOrUpdateSchemaDto,
    uow: UOWDepAsync,
    user: UserModel = Depends(current_user),
):
    async with uow:
        result = await match_result_service.set_match_result(
            tournament_id=tournament_id,
            series_id=series_id,
            match_id=match_id,
            schema=schema,
            uow=uow,
            user=user,
        )
    return result


@router.get(
    "/{tournament_id}/score-logs",
    response_model=dict,
)
async def get_match_score_logs(
    tournament_id: int,
    uow: UOWDepAsync,
    page: int = Query(1, ge=0),
    per_page: int = Query(50, ge=1, le=200),
    match_id: Optional[UUID] = Query(None),
    user: UserModel = Depends(current_user),
):
    """Журнал изменений счёта и статусов матчей турнира."""
    async with uow:
        result = await match_score_log_service.get_logs_paginated(
            uow=uow,
            tournament_id=tournament_id,
            user=user,
            page=page,
            per_page=per_page,
            match_id=match_id,
        )
    return result


@router.get(
    "/{tournament_id}/score-logs/matches",
    response_model=List[MatchScoreLogMatchOptionSchema],
)
async def get_match_score_logs_matches(
    tournament_id: int,
    uow: UOWDepAsync,
    user: UserModel = Depends(current_user),
):
    """Список матчей турнира для фильтра журнала."""
    async with uow:
        result = await match_score_log_service.get_match_options(
            uow=uow,
            tournament_id=tournament_id,
            user=user,
        )
    return result


@router.get("/{tournament_id}/complaints")
async def get_tournament_complaints(
    tournament_id: int,
    uow: UOWDepAsync,
    filter_instance: MathComplaintModelFilter = FilterDepends(MathComplaintModelFilter),
    page: int = Query(1, ge=0),
    per_page: int = Query(100, ge=0),
    order_by: Optional[List[str]] = Query(None),
    search: str = Query(None),
    user: UserModel = Depends(current_user),
):
    async with uow:
        result = await match_complaint_service.get_tournament_complaints_paginated(
            uow=uow,
            tournament_id=tournament_id,
            page=page,
            per_page=per_page,
            order_by=order_by,
            search=search,
            filter_instance=filter_instance,
            user=user,
        )
    return result


@router.get("/{tournament_id}/series/{series_id}/complaints")
async def get_series_complaints(
    tournament_id: int,
    series_id: SeriesIdDep,
    uow: UOWDepAsync,
    filter_instance: MathComplaintModelFilter = FilterDepends(MathComplaintModelFilter),
    page: int = Query(1, ge=0),
    per_page: int = Query(100, ge=0),
    order_by: Optional[List[str]] = Query(None),
    search: str = Query(None),
    user: UserModel = Depends(current_user),
):
    async with uow:
        result = await match_complaint_service.get_series_complaints_paginated(
            uow=uow,
            tournament_id=tournament_id,
            series_id=series_id,
            page=page,
            per_page=per_page,
            order_by=order_by,
            search=search,
            filter_instance=filter_instance,
            user=user,
        )
    return result


@router.get("/{tournament_id}/series/{series_id}/matches/{match_id}/complaints")
async def get_match_complaints(
    tournament_id: int,
    series_id: SeriesIdDep,
    match_id: MatchIdDep,
    uow: UOWDepAsync,
    filter_instance: MathComplaintModelFilter = FilterDepends(MathComplaintModelFilter),
    page: int = Query(1, ge=0),
    per_page: int = Query(100, ge=0),
    order_by: Optional[List[str]] = Query(None),
    search: str = Query(None),
    user: UserModel = Depends(current_user),
):
    async with uow:
        result = await match_complaint_service.get_match_complaints_paginated(
            uow=uow,
            tournament_id=tournament_id,
            series_id=series_id,
            match_id=match_id,
            page=page,
            per_page=per_page,
            order_by=order_by,
            search=search,
            filter_instance=filter_instance,
            user=user,
        )
    return result


@router.post(
    path="/{tournament_id}/series/{series_id}/matches/{match_id}/complaints",
    response_model=MatchComplaintReadSchema,
)
async def create_match_complaint(
    tournament_id: int,
    series_id: SeriesIdDep,
    match_id: MatchIdDep,
    schema: MatchComplaintCreateSchemaDto,
    uow: UOWDepAsync,
    user: UserModel = Depends(current_user),
):
    async with uow:
        result = await match_complaint_service.create_complaint(
            tournament_id=tournament_id,
            series_id=series_id,
            match_id=match_id,
            schema=schema,
            uow=uow,
            user=user,
        )
    return result


@router.patch(
    path="/{tournament_id}/series/{series_id}/matches/{match_id}/complaints/{complaint_id}",
    response_model=MatchComplaintReadSchema,
)
async def update_match_complaint(
    tournament_id: int,
    series_id: SeriesIdDep,
    match_id: MatchIdDep,
    complaint_id: UUID,
    schema: MatchComplaintUpdateSchema,
    uow: UOWDepAsync,
    user: UserModel = Depends(current_user),
):
    async with uow:
        result = await match_complaint_service.update_complaint(
            tournament_id=tournament_id,
            series_id=series_id,
            match_id=match_id,
            complaint_id=complaint_id,
            schema=schema,
            uow=uow,
            user=user,
        )
    return result
