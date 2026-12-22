from backlib.repos import BaseAsyncRepo
from cuply.matches.models import MatchScoreLogModel


class MatchScoreLogAsyncRepo(BaseAsyncRepo):
    model = MatchScoreLogModel
