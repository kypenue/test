import datetime as dt

from sqlalchemy import select, exists
from sqlalchemy.orm import selectinload

from config import ConfigEnv
from backlib.repos import BaseAsyncRepo
from cuply.teams.models import WebSocketTeamMessageModel, WebSocketTeamMessageDeliveryModel

# Сколько максимум сообщений подбирать за один цикл поллинга. Раньше
# запрос без LIMIT сканировал весь `websocket_team_messages` целиком
# при каждом тике (каждые 0.3с, в каждом из N воркеров) вместе с
# selectinload всех deliveries по каждому сообщению - стоимость тика
# росла вместе с общим количеством когда-либо созданных сообщений и
# при активных live-турнирах (частые ставки на аукционах) устраивала
# CPU/RAM пики.
NOT_DELIVERED_MESSAGES_LIMIT = 200

# Сообщения старше этого возраста уже не имеет смысла доставлять по
# вебсокету - живой клиент их не ждёт. Ограничивает и объём
# сканируемых строк, и защищает от повторной обработки старого
# бэклога после того, как WORKER_START_DATETIME обнулился при
# рестарте воркера.
NOT_DELIVERED_MESSAGES_MAX_AGE = dt.timedelta(minutes=2)


class WebSocketTeamMessageAsyncRepo(BaseAsyncRepo):
    model = WebSocketTeamMessageModel

    def get_full_message_query(self, *filters):
        return select(WebSocketTeamMessageModel).filter(*filters).options(
            selectinload(WebSocketTeamMessageModel.deliveries)
        )

    async def get_full_message(self, *filters):
        result = await self.session.execute(self.get_full_message_query(*filters))
        return result.scalar_one_or_none()

    async def get_full_messages(self, *filters):
        result = await self.session.execute(self.get_full_message_query(*filters))
        return result.scalars().all()

    async def get_not_delivered_messages(
        self, *filters,
    ):
        cutoff = dt.datetime.utcnow() - NOT_DELIVERED_MESSAGES_MAX_AGE

        result = await self.session.execute(
            self.get_full_message_query(
                WebSocketTeamMessageModel.created_at >= cutoff,
                ~exists().where(
                    (WebSocketTeamMessageDeliveryModel.message_id == WebSocketTeamMessageModel.id) &
                    (WebSocketTeamMessageDeliveryModel.worker_id == ConfigEnv.WORKER_ID) &
                    (WebSocketTeamMessageDeliveryModel.created_at >= ConfigEnv.WORKER_START_DATETIME),
                ),
                *filters,
            ).order_by(WebSocketTeamMessageModel.created_at.asc()).limit(NOT_DELIVERED_MESSAGES_LIMIT),
        )
        return result.scalars().all()

    async def delete_older_than(self, cutoff: dt.datetime) -> None:
        """
        Удаляет сообщения старше `cutoff`. Таблица - по сути очередь для
        живых вебсокет-обновлений (аукционные ставки и т.п.), доставленные
        и просроченные записи никому не нужны, а без чистки она растёт
        бесконечно и делает каждый цикл поллинга в `start_polling` всё
        дороже. Связанные `websocket_team_message_deliveries` удаляются
        через ON DELETE CASCADE (см. миграцию 0089).
        """
        await self.delete_by(WebSocketTeamMessageModel.created_at < cutoff)


class WebSocketTeamMessageDeliveryAsyncRepo(BaseAsyncRepo):
    model = WebSocketTeamMessageDeliveryModel
