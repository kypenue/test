""" Service for organizer-driven manual participant management: adding an
existing site account, or creating/adding a one-off LAN guest, directly to
a tournament with RegistrationTypes.MANUAL, bypassing the self-registration
flow (registration window, telegram verification, age checks, etc.) — the
organizer is trusted to curate the list themselves. Only the participants
limit (should_limit_participants/participants_number) still applies. """
from cuply.accounts.models import AccountModel
from cuply.auth.models import UserModel
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from cuply.tournaments.exceptions.registration import (
    ManualRegistrationNotAllowedError,
    TooManyParticipantsError,
    UserAlreadyRegisteredError,
)
from cuply.tournaments.models import (
    RegistrationStatus,
    RegistrationTypes,
    TournamentModel,
    TournamentRegisteredUserModel,
)
from cuply.tournaments.schemas.registration import TournamentRegisteredUserReadSchema
from cuply.tournaments.services.lan_guests import LanGuestService
from cuply.tournaments.services.permissions import TournamentPermissionService
from backlib.repo_helpers import raise_not_found_if_none


class ManualRegistrationService:
    def __init__(self):
        self.lan_guest_service = LanGuestService()
        self.permission_service = TournamentPermissionService()

    async def _check_tournament_allows_manual_registration(
        self,
        uow: AsyncUnitOfWork,
        tournament_id: int,
        user: UserModel,
    ) -> TournamentModel:
        tournament = await uow.tournament_repo.find_one(id=tournament_id)
        raise_not_found_if_none(tournament, tournament_id)

        await self.permission_service.check_can_manage_tournament(uow, user, tournament=tournament)

        if tournament.registration_type != RegistrationTypes.MANUAL:
            raise ManualRegistrationNotAllowedError()
        return tournament

    @staticmethod
    async def _check_participants_limit(uow: AsyncUnitOfWork, tournament: TournamentModel):
        approved_registration_count = await uow.registration_repo.get_approved_registration_count(tournament.id)
        if tournament.should_limit_participants and approved_registration_count >= tournament.participants_number:
            raise TooManyParticipantsError()

    async def _add_account_to_tournament(
        self,
        uow: AsyncUnitOfWork,
        tournament: TournamentModel,
        account: AccountModel,
    ) -> TournamentRegisteredUserReadSchema:
        existing = await uow.registration_repo.get_full_participant(
            TournamentRegisteredUserModel.tournament_id == tournament.id,
            TournamentRegisteredUserModel.account_id == account.id,
        )
        if existing is not None:
            raise UserAlreadyRegisteredError()

        await self._check_participants_limit(uow, tournament)

        registration_id = await uow.registration_repo.add_one({
            "tournament_id": tournament.id,
            "account_id": account.id,
            "status": RegistrationStatus.APPROVED,
        })
        await uow.commit()

        registration = await uow.registration_repo.get_full_participant(
            TournamentRegisteredUserModel.id == registration_id,
        )
        return TournamentRegisteredUserReadSchema.model_validate(registration)

    async def add_account(
        self,
        uow: AsyncUnitOfWork,
        tournament_id: int,
        account_id: int,
        user: UserModel,
    ) -> TournamentRegisteredUserReadSchema:
        """ Organizer adds an existing site account to a MANUAL-registration tournament. """
        tournament = await self._check_tournament_allows_manual_registration(uow, tournament_id, user)

        account = await uow.account_repo.find_one(id=account_id)
        raise_not_found_if_none(account, account_id)

        return await self._add_account_to_tournament(uow, tournament, account)

    async def add_lan_guest(
        self,
        uow: AsyncUnitOfWork,
        tournament_id: int,
        name: str,
        user: UserModel,
    ) -> TournamentRegisteredUserReadSchema:
        """ Organizer creates a new one-off LAN guest profile and adds it to
        a MANUAL-registration, is_lan tournament in one step. """
        tournament = await self._check_tournament_allows_manual_registration(uow, tournament_id, user)

        account = await self.lan_guest_service.create_guest(uow, tournament, name)

        return await self._add_account_to_tournament(uow, tournament, account)

    async def remove_participant(
        self,
        uow: AsyncUnitOfWork,
        tournament_id: int,
        registration_id: int,
        user: UserModel,
    ):
        """ Organizer removes a manually-added participant from the tournament. """
        await self._check_tournament_allows_manual_registration(uow, tournament_id, user)

        registration = await uow.registration_repo.find_one(id=registration_id, tournament_id=tournament_id)
        raise_not_found_if_none(registration, registration_id)

        await uow.registration_repo.delete_one(registration.id)
        await uow.commit()
