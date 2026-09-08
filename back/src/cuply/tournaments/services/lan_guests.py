""" Service for creating one-off LAN guest profiles (no real email/password,
scoped to a single tournament by name uniqueness). """
import datetime
import secrets
import uuid

from fastapi_users.password import PasswordHelper
from sqlalchemy.exc import IntegrityError

from cuply.accounts.models import AccountModel
from cuply.auth.models import UserModel, UserRoles
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.tournaments.exceptions.registration import (
    GuestNameAlreadyTakenError,
    NotLanTournamentError,
)
from cuply.tournaments.models import TournamentModel

_password_helper = PasswordHelper()


class LanGuestService:
    """ Creates/reuses one-off "guest" UserModel + AccountModel pairs for LAN
    tournaments with manual registration, where organizers add participants
    by a plain display name instead of a real site account. """

    @staticmethod
    def _generate_guest_credentials() -> tuple[str, str]:
        """ Generates a unique, unusable email/username pair for a guest user.
        Nobody is meant to log in as this user; the random suffix only exists
        to satisfy the unique/not-null constraints on UserModel. """
        token = secrets.token_hex(8)
        return f"guest-{token}@lan.cuply.internal", f"guest_{token}"

    async def create_guest(
        self,
        uow: AsyncUnitOfWork,
        tournament: TournamentModel,
        name: str,
    ) -> AccountModel:
        """ Creates a new guest user+account scoped to this tournament.
        Raises GuestNameAlreadyTakenError if the name is already used in this
        tournament, and NotLanTournamentError if the tournament is not marked as LAN. """
        if not tournament.is_lan:
            raise NotLanTournamentError()

        name = name.strip()

        platform_id = None
        if tournament.platforms:
            platform_id = tournament.platforms[0].id

        email, username = self._generate_guest_credentials()

        user_id = None
        try:
            user_id = await uow.user_repo.add_one({
                "email": email,
                "username": username,
                "hashed_password": _password_helper.hash(_password_helper.generate()),
                "name": name,
                "surname": "",
                "birth_date": datetime.date(1970, 1, 1),
                "role": UserRoles.PLAYER,
                "is_active": False,
                "is_verified": False,
                "is_guest": True,
                "guest_tournament_id": tournament.id,
            })
            await uow.commit()
        except IntegrityError as e:
            await uow.rollback()
            if "ix_users_unique_guest_name_per_tournament" in str(e.orig):
                raise GuestNameAlreadyTakenError() from e
            raise

        account_id = await uow.account_repo.add_one({
            "game_id": tournament.game_id,
            "platform_id": platform_id,
            "login": name,
            "user_id": user_id,
        })
        await uow.commit()

        return await uow.account_repo.find_one(id=account_id)
