# cuply/upload/service.py

import mimetypes
import os
from tempfile import NamedTemporaryFile
from typing import List, Optional
from uuid import uuid4

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from fastapi import HTTPException, UploadFile
from starlette import status
from starlette.concurrency import run_in_threadpool
from starlette.responses import StreamingResponse

from backlib.repo_helpers import raise_not_found_if_none
from config import ConfigEnv
from constants import NOT_ENOUGH_PERMISSIONS_MSG, UPLOAD_ERROR_MSG
from cuply.auth.models import UserModel
from cuply.cuply_unit_of_work import SyncUnitOfWork, AsyncUnitOfWork
from cuply.upload.schemas import UploadRead, UploadCreate, UploadResultRs
from logs import cuply_logger

GENERIC_CONTENT_TYPES = {
    "application/octet-stream",
    "binary/octet-stream",
}

MAX_UPLOAD_SIZE = 10 * 1024 * 1024  # 10 MB
UPLOAD_CHUNK_SIZE = 1024 * 1024  # 1 MB, для чтения при загрузке
S3_STREAM_CHUNK_SIZE = 64 * 1024  # 64 KB, для отдачи файлов из S3


def _guess_content_type_from_bytes(head: bytes) -> Optional[str]:
    """Определяет image content-type по magic bytes, если S3 не хранит ContentType."""
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if head.startswith(b"RIFF") and head[8:12] == b"WEBP":
        return "image/webp"
    return None


class UploadService:
    def __init__(self):
        self.session = boto3.session.Session(
            aws_access_key_id=ConfigEnv.S3_ACCESS,
            aws_secret_access_key=ConfigEnv.S3_SECRET,
        )
        # Синхронный boto3 по умолчанию ждёт до 60 с и держит всего
        # 10 соединений. Под страницей со множеством картинок это
        # приводит к долгим зависаниям запросов, поэтому задаём
        # разумные таймауты и больший пул.
        self.s3_client = self.session.client(
            service_name="s3",
            endpoint_url=ConfigEnv.S3_ENDPOINT_URL,
            config=Config(
                connect_timeout=3,
                read_timeout=10,
                retries={"max_attempts": 2, "mode": "standard"},
                max_pool_connections=50,
            ),
        )
        self.bucket = ConfigEnv.S3_BUCKET

    @staticmethod
    def _resolve_content_type_and_stream(result: dict, object_key: str, chunk_size: int = S3_STREAM_CHUNK_SIZE):
        """
        Определяет content-type и возвращает генератор чанков тела файла,
        не читая файл целиком в память. Если ContentType из S3 отсутствует
        и по расширению угадать не удалось — читает только первые 16 байт
        для сниффинга по magic bytes, а затем "приклеивает" их обратно
        к потоку, чтобы не потерять начало файла.
        """
        body = result["Body"]
        content_type = result.get("ContentType")

        if content_type and content_type.lower() not in GENERIC_CONTENT_TYPES:
            def stream():
                yield from body.iter_chunks(chunk_size=chunk_size)
            return content_type, stream()

        guessed_type, _ = mimetypes.guess_type(object_key)
        if guessed_type:
            def stream():
                yield from body.iter_chunks(chunk_size=chunk_size)
            return guessed_type, stream()

        # Не смогли определить тип ни из S3, ни по расширению —
        # читаем небольшой head-чанк и склеиваем его обратно с потоком.
        head = body.read(16)
        content_type = _guess_content_type_from_bytes(head) or content_type

        def stream():
            yield head
            yield from body.iter_chunks(chunk_size=chunk_size)

        return content_type, stream()

    @staticmethod
    def _raise_from_s3_error(e: Exception, context: str = "") -> None:
        """
        Переводит ошибку boto3/botocore в корректный HTTPException.

        Раньше код проверял hasattr(e, "message") - у современных
        ClientError такого атрибута нет (это устаревший паттерн из
        старого boto), поэтому ветка всегда уходила в else и отдавала
        400 даже для "файла не существует" (NoSuchKey/404), хотя по
        смыслу это 404 Not Found, а не ошибка запроса клиента.
        """
        if isinstance(e, ClientError):
            error_code = e.response.get("Error", {}).get("Code", "")
            error_message = e.response.get("Error", {}).get("Message", str(e))
            status_code = e.response.get("ResponseMetadata", {}).get("HTTPStatusCode")

            if error_code in ("NoSuchKey", "404"):
                cuply_logger.warning(f"S3 object not found ({context}): {error_message}")
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Файл не найден")

            cuply_logger.error(f"S3 ClientError ({context}): {error_code} {error_message}")
            raise HTTPException(
                status_code=status_code if isinstance(status_code, int) else status.HTTP_400_BAD_REQUEST,
                detail=error_message,
            )

        cuply_logger.error(f"S3 error ({context}): {e}")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    # -----------------------------
    # Методы, которые работают c SyncUnitOfWork:
    # -----------------------------
    def get(self, uow: SyncUnitOfWork, upload_id: int) -> UploadRead:
        item = uow.upload_repo.find_one(id=upload_id)
        raise_not_found_if_none(item, upload_id)
        return item

    def get_all(self, uow: SyncUnitOfWork) -> List[UploadRead]:
        items = uow.upload_repo.find_all()
        return items

    def create(self, uow: SyncUnitOfWork, data_create: UploadCreate) -> UploadRead:
        data = data_create.model_dump(exclude_unset=True)
        item_id = uow.upload_repo.add_one(data)
        uow.commit()
        upload = uow.upload_repo.find_one(id=item_id)
        return UploadRead.model_validate(upload)

    def delete(self, uow: SyncUnitOfWork, upload_id: int, user: UserModel) -> Optional[int]:
        """
        Старый синхронный метод удаления, где обязательно проверяем владельца.
        """
        item = uow.upload_repo.find_one(id=upload_id)
        raise_not_found_if_none(item, upload_id)

        # Проверяем владельца
        if item.owner_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=NOT_ENOUGH_PERMISSIONS_MSG
            )

        # Удаляем из базы
        item_id = uow.upload_repo.delete_one(upload_id)
        uow.commit()

        # Удаляем файл в s3
        self.s3_client.delete_object(Bucket=self.bucket, Key=item.object_key)

        return item_id

    def upload_file(
            self,
            uow: SyncUnitOfWork,
            file: UploadFile,
            user: UserModel,
            content_category,
    ) -> UploadResultRs:
        temp = NamedTemporaryFile(delete=False)
        try:
            try:
                total_size = 0
                with temp as f:
                    while chunk := file.file.read(UPLOAD_CHUNK_SIZE):
                        total_size += len(chunk)
                        if total_size > MAX_UPLOAD_SIZE:
                            raise HTTPException(
                                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                                detail=f"Файл слишком большой, максимум {MAX_UPLOAD_SIZE // (1024 * 1024)} МБ",
                            )
                        f.write(chunk)
            except HTTPException:
                raise
            except Exception as e:
                cuply_logger.error(e)
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=UPLOAD_ERROR_MSG)
            finally:
                file.file.close()

            saved_key = str(uuid4())
            saved_key = f"{user.id}-{saved_key}"
            cuply_logger.info(f"Uploading file '{temp.name}' from user '{user.id}'")

            content_type, _ = mimetypes.guess_type(file.filename or "")
            extra_args = {"ContentType": content_type} if content_type else {}

            self.s3_client.upload_file(
                temp.name,
                self.bucket,
                saved_key,
                ExtraArgs=extra_args,
            )
            upload_read: UploadRead = self.create(
                uow,
                data_create=UploadCreate(
                    name=temp.name,
                    owner_id=user.id,
                    bucket=self.bucket,
                    object_key=saved_key,
                    content_category=content_category
                )
            )
        except HTTPException:
            raise
        except Exception as e:
            cuply_logger.error(e)
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=UPLOAD_ERROR_MSG)
        finally:
            os.remove(temp.name)

        return UploadResultRs(id=upload_read.id, s3_key=saved_key)

    # -----------------------------
    # Методы, которые работают c AsyncUnitOfWork:
    # -----------------------------
    async def download_profile_photo(self, uow: AsyncUnitOfWork, user_id: int):
        latest_profile_upload = await uow.upload_repo.find_profile_by_owner(owner_id=user_id)
        if latest_profile_upload is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Изображение не найдено"
            )
        try:
            # boto3 синхронный: в потоке, чтобы не блокировать event loop.
            result = await run_in_threadpool(
                self.s3_client.get_object,
                Bucket=self.bucket,
                Key=latest_profile_upload.object_key,
            )
            content_type, stream = self._resolve_content_type_and_stream(
                result, object_key=latest_profile_upload.object_key
            )
            return StreamingResponse(
                content=stream,
                media_type=content_type,
            )
        except (BotoCoreError, ClientError) as e:
            self._raise_from_s3_error(e, context=f"profile photo for user_id={user_id}")

    async def delete_profile_photo(self, uow: AsyncUnitOfWork, user_id: int):
        """
        Удаление Профильного фото (асинхронное).
        """
        latest_profile_upload = await uow.upload_repo.find_profile_by_owner(owner_id=user_id)
        if latest_profile_upload is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Изображение не найдено"
            )
        object_key = latest_profile_upload.object_key
        await uow.upload_repo.delete_one(latest_profile_upload.id)
        # Коммитим удаление записи ДО удаления файла. Иначе __aexit__ UOW
        # откатит транзакцию, файл в S3 уже будет удалён, а photo_url
        # продолжит указывать на несуществующий объект — аватар навсегда
        # останется «битой» картинкой.
        await uow.commit()
        try:
            # boto3 синхронный: в потоке, чтобы не блокировать event loop
            # (connect/read-таймауты S3 в сумме могут превышать 30 секунд).
            await run_in_threadpool(
                self.s3_client.delete_object,
                Bucket=self.bucket,
                Key=object_key,
            )
        except (BotoCoreError, ClientError) as e:
            # Запись уже удалена. Осиротевший объект в бакете безвреден,
            # а пользователь не должен получать ошибку из-за сбоя S3.
            cuply_logger.error(f"Не удалось удалить файл профиля {object_key}: {e}")

    async def download_static_file(self, object_key: str):
        try:
            # Картинки запрашиваются десятками одновременно. Синхронный
            # get_object здесь блокировал бы event loop и ставил обычные
            # API-запросы в очередь за картинками, поэтому уводим его
            # в пул потоков.
            result = await run_in_threadpool(
                self.s3_client.get_object,
                Bucket=self.bucket,
                Key=object_key,
            )
            content_type, stream = self._resolve_content_type_and_stream(result, object_key=object_key)
            # Ключ объекта уникален и меняется при загрузке нового файла,
            # поэтому содержимое можно кэшировать надолго.
            return StreamingResponse(
                content=stream,
                media_type=content_type,
                headers={
                    "Cache-Control": "public, max-age=31536000, immutable",
                },
            )
        except (BotoCoreError, ClientError) as e:
            self._raise_from_s3_error(e, context=f"static file object_key={object_key}")

    async def async_delete_file(
            self,
            uow: AsyncUnitOfWork,
            upload_id: int,
            check_owner: bool = False,
            user: Optional[UserModel] = None,
    ) -> None:
        """
        Асинхронный метод удаления UploadModel + файла в s3.
        Если check_owner=True, тогда проверяем, что user.owner_id совпадает.
        Если user=None, то не проверяем владельца.
        """
        item = await uow.upload_repo.find_one(id=upload_id)
        if not item:
            return  # уже нет в БД

        if check_owner and user:
            if item.owner_id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=NOT_ENOUGH_PERMISSIONS_MSG
                )

        # Удаляем запись из БД
        await uow.upload_repo.delete_one(upload_id)
        # Удаляем файл из s3 (синхронный boto3 — в пул потоков)
        await run_in_threadpool(
            self.s3_client.delete_object,
            Bucket=self.bucket,
            Key=item.object_key,
        )

        # !!! не забыть commit() сделать снаружи, если нужно
