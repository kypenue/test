class BaseTournamentRoleException(Exception):
    ...


class UserCannotDeleteOwnTournamentRolesException(BaseTournamentRoleException):
    ...


class UserCannotAssignOwnTournamentRolesException(BaseTournamentRoleException):
    """ Нельзя менять собственную роль в турнире (в том числе понижать её). """


class UserAlreadyHasTournamentRoleException(BaseTournamentRoleException):
    """ У пользователя уже есть запрошенная роль в турнире. """
