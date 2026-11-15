from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, Path, status

from backlib.unit_of_work import AbstractUnitOfWork
from cuply.cuply_unit_of_work import SyncUnitOfWork, AsyncUnitOfWork

UOWDep = Annotated[AbstractUnitOfWork, Depends(SyncUnitOfWork)]

UOWDepAsync = Annotated[AbstractUnitOfWork, Depends(AsyncUnitOfWork)]


async def resolve_series_id(
    tournament_id: int = Path(...),
    series_id: str = Path(...),
) -> UUID:
    """
    Публичный идентификатор серии в URL.

    В ссылках серия задаётся коротким номером внутри турнира
    (/tournaments/446/series/1), но все внутренние сервисы работают с
    UUID. UUID-ссылки тоже поддерживаем, чтобы старые закладки не ломались.
    """
    try:
        return UUID(series_id)
    except (ValueError, AttributeError, TypeError):
        pass

    if not str(series_id).isdigit():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Series not found",
        )

    series_uuid = None
    uow = AsyncUnitOfWork()
    async with uow:
        series = await uow.series.find_one(
            tournament_id=tournament_id,
            number=int(series_id),
        )
        if series:
            series_uuid = series.id

    if not series_uuid:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Series not found",
        )

    return series_uuid


SeriesIdDep = Annotated[UUID, Depends(resolve_series_id)]


async def resolve_match_id(
    series_id: Annotated[UUID, Depends(resolve_series_id)],
    match_id: str = Path(...),
) -> UUID:
    """
    Публичный идентификатор матча: номер матча внутри серии.
    UUID также принимается.
    """
    try:
        return UUID(match_id)
    except (ValueError, AttributeError, TypeError):
        pass

    if not str(match_id).isdigit():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found",
        )

    match_uuid = None
    uow = AsyncUnitOfWork()
    async with uow:
        match = await uow.match_repo.find_one(
            series_id=series_id,
            match_number=int(match_id),
        )
        if match:
            match_uuid = match.id

    if not match_uuid:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found",
        )

    return match_uuid


MatchIdDep = Annotated[UUID, Depends(resolve_match_id)]
