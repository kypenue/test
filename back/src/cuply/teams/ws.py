import asyncio
from collections import defaultdict

from fastapi import WebSocket

from config import ConfigEnv
from cuply.cuply_unit_of_work import AsyncUnitOfWork
from logs import cuply_logger

POLLING_INTERVAL: float = 0.3


class TournamentWebsocketConnectionManager:
    def __init__(self):
        self.active_connections = defaultdict(list)

    async def connect(self, tournament_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[tournament_id].append(websocket)

    def disconnect(self, tournament_id, websocket: WebSocket):
        if websocket in self.active_connections[tournament_id]:
            self.active_connections[tournament_id].remove(websocket)
        # Не оставляем пустые списки в defaultdict - иначе словарь
        # active_connections бесконечно растёт по числу когда-либо
        # упомянутых tournament_id, даже если все соединения по ним
        # давно отвалились.
        if not self.active_connections[tournament_id]:
            del self.active_connections[tournament_id]

    async def broadcast(self, tournament_id: int, message: dict):
        # Мёртвые соединения (клиент закрыл вкладку без ошибки при
        # следующей отправке) раньше никогда не удалялись из
        # active_connections - список рос бесконечно, пока процесс жив.
        # Теперь на каждый broadcast явно выкидываем "мёртвые" сокеты.
        dead_connections = []
        for conn in self.active_connections[tournament_id]:
            try:
                await conn.send_json(message)
            except Exception:
                dead_connections.append(conn)

        for conn in dead_connections:
            self.disconnect(tournament_id, conn)

    async def prune_stale_connections(self):
        """
        Периодическая уборка: закрывает и удаляет соединения, которые
        уже не в состоянии CONNECTED (клиент отвалился, но broadcast
        по этому tournament_id давно не вызывался, поэтому естественная
        чистка через `broadcast` до них не добралась).
        """
        from starlette.websockets import WebSocketState

        for tournament_id in list(self.active_connections.keys()):
            dead_connections = [
                conn for conn in self.active_connections[tournament_id]
                if conn.client_state != WebSocketState.CONNECTED
            ]
            for conn in dead_connections:
                self.disconnect(tournament_id, conn)

    async def start_polling(self):
        prune_counter = 0
        while True:
            try:
                await asyncio.sleep(POLLING_INTERVAL)
                uow = AsyncUnitOfWork()
                async with uow:
                    await self.poll_messages(uow)

                # Раз в ~100 итераций (примерно раз в 30 сек при
                # POLLING_INTERVAL=0.3) прибираем протухшие соединения,
                # даже если broadcast по ним давно не было.
                prune_counter += 1
                if prune_counter >= 100:
                    prune_counter = 0
                    await self.prune_stale_connections()
            except Exception as ex:
                cuply_logger.exception(ex)

    async def poll_messages(self, uow: AsyncUnitOfWork):
        messages = await uow.websocket_team_message.get_not_delivered_messages()

        for message in messages:
            await self.broadcast(message.tournament_id, message.value)

            await uow.websocket_team_message_delivery.add_one({
                'worker_id': ConfigEnv.WORKER_ID,
                'message_id': message.id,
            })

        if messages:
            await uow.commit()


manager = TournamentWebsocketConnectionManager()
