"""Add uploads.is_available flag for objects lost in the bucket

Revision ID: 0091
Revises: 0090
Create Date: 2026-11-08 00:00:00.000000

Зачем: часть записей в uploads ссылается на объекты, которых уже нет в
MinIO (потеряны при переносе/пересоздании бакета). До этой миграции такие
записи отдавались клиенту как фото и превращались в 404 на каждый показ.

NULL — запись ещё не проверялась. False — объекта нет, запись не отдаётся.
Скрипт cuply.upload.storage_health выставляет False для потерянных и
удаляет потерянные профильные фото.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0091'
down_revision: Union[str, None] = '0090'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'uploads',
        sa.Column('is_available', sa.Boolean(), nullable=True, server_default=None),
    )
    # Частичный индекс: выборка аватара идёт по owner_id + категории и берёт
    # только показываемые записи. Большинство существующих строк в него
    # не попадёт (is_available IS NULL), индекс останется маленьким.
    op.create_index(
        'ix_uploads_profile_available',
        'uploads',
        ['owner_id', 'content_category'],
        unique=False,
        postgresql_where=sa.text(
            "content_category = 'PROFILE' AND is_removed = false AND is_available IS NOT FALSE"
        ),
    )


def downgrade() -> None:
    op.drop_index('ix_uploads_profile_available', table_name='uploads')
    op.drop_column('uploads', 'is_available')
