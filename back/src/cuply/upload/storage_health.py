"""Скрипт проверки/чистки потерянных объектов в бакете.

Запуск в контейнере приложения (после alembic upgrade head):

    python -m cuply.upload.storage_health --dry-run   # отчёт, без изменений
    python -m cuply.upload.storage_health             # пометить/удалить

Скрипт идемпотентен: повторный запуск ничего не изменит.
"""
import argparse
import sys
from collections import Counter

from botocore.exceptions import BotoCoreError, ClientError
from sqlalchemy import delete, update

from config import ConfigEnv
from cuply.cuply_unit_of_work import SyncUnitOfWork
from cuply.upload.models import UploadModel
from cuply.upload.schemas import UploadContentCategory
from cuply.upload.service import UploadService
from logs import cuply_logger


def list_bucket_keys(s3_client, bucket: str) -> set:
    keys = set()
    for page in s3_client.get_paginator("list_objects_v2").paginate(Bucket=bucket):
        for obj in page.get("Contents", []):
            keys.add(obj["Key"])
    return keys


def split_by_presence(s3_client, bucket: str, uploads) -> tuple:
    """
    Разделяет записи на (нет объекта, не удалось проверить).

    Неудача S3 (сеть, права) — не повод писать в БД «файла нет»: иначе при
    первом же сбое рабочие аватарки помечаются потерянными.
    """
    missing, unknown = [], []
    for upload in uploads:
        try:
            s3_client.head_object(Bucket=bucket, Key=upload.object_key)
        except ClientError as e:
            code = e.response.get("Error", {}).get("Code", "")
            if code in ("404", "NoSuchKey", "NotFound"):
                missing.append(upload)
            else:
                unknown.append((upload, f"{code}: {e}"))
        except BotoCoreError as e:
            unknown.append((upload, str(e)))
    return missing, unknown


def run(dry_run: bool = True, max_errors: int = 10) -> int:
    service = UploadService()
    bucket = ConfigEnv.S3_BUCKET

    # UOW.__enter__ не возвращает self (возвращает None), поэтому входим явно.
    uow = SyncUnitOfWork()
    uow.__enter__()
    try:
        uploads = uow.upload_repo.find_all()
        db_keys = {u.object_key for u in uploads}
        bucket_keys = list_bucket_keys(service.s3_client, bucket)
        orphans = bucket_keys - db_keys

        key_counts = Counter(u.object_key for u in uploads)
        duplicates = {key: count for key, count in key_counts.items() if count > 1}
        print(f"БД: {len(uploads)} записей, бакет '{bucket}': {len(bucket_keys)} объектов")
        print(f"записей без файла в бакете: {len(db_keys - bucket_keys)}")
        if duplicates:
            # Две записи на один объект: одна из них «мёртвая» и только
            # плодит лишние обращения к S3.
            print(f"дубликатов object_key: {len(duplicates)} -> {duplicates}")
        print(f"объектов в бакете без записи в БД (сайт их не отдаёт): {len(orphans)}")

        missing, unknown = split_by_presence(service.s3_client, bucket, uploads)
        by_category = Counter(u.content_category or "UNKNOWN" for u in missing)
        print(f"проверено head_object: файла нет у {len(missing)} записей -> {dict(by_category)}")
        for upload, error in unknown[:max_errors]:
            print(f"  не проверено id={upload.id} key={upload.object_key}: {error}")
        if len(unknown) > max_errors:
            print(f"  ... и ещё {len(unknown) - max_errors}")

        if dry_run:
            for key in sorted(orphans)[:max_errors]:
                print(f"  без записи в БД: {key}")
            print("dry-run: в БД ничего не изменено")
            return 0

        if unknown:
            print(
                f"ошибок проверки S3: {len(unknown)} — изменения в БД отменены, "
                "чтобы не пометить рабочие фото потерянными",
                file=sys.stderr,
            )
            return 2

        lost_profile_ids = [
            u.id for u in missing
            if u.content_category == UploadContentCategory.PROFILE.value
        ]
        lost_profile = set(lost_profile_ids)
        other_ids = [u.id for u in missing if u.id not in lost_profile]

        # Профильные фото: записи об утерянных файлах удаляем целиком, они
        # ничего не дают, кроме 404. Остальные категории (команды, шапки)
        # помечаем недоступными: их может использовать другой код, и удалять
        # чужие записи без явного решения нельзя.
        if other_ids:
            uow.session.execute(
                update(UploadModel).where(UploadModel.id.in_(other_ids)).values(is_available=False)
            )
        if lost_profile_ids:
            uow.session.execute(
                delete(UploadModel).where(UploadModel.id.in_(lost_profile_ids))
            )
        uow.commit()

        print(f"помечено недоступными (не профильные): {len(other_ids)}")
        print(f"удалено потерянных профильных фото: {len(lost_profile_ids)}")
        return 0
    finally:
        uow.__exit__(None, None, None)


def main() -> int:
    parser = argparse.ArgumentParser(description="Проверка/чистка потерянных объектов в бакете.")
    parser.add_argument("--dry-run", action="store_true", help="только отчёт, без изменений в БД")
    args = parser.parse_args()
    try:
        return run(dry_run=args.dry_run)
    except Exception as e:  # noqa: BLE001 — CLI должен завершиться с кодом, а не трассировкой
        cuply_logger.error(f"storage health failed: {e}")
        print(f"ошибка: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
