from sqlalchemy import Column, Integer, Text, TIMESTAMP, ForeignKey, Boolean, and_
from sqlalchemy.ext.hybrid import hybrid_property

from backlib.databases import BaseOrmModel
from constants import TIME_FORMAT
from cuply.upload.schemas import UploadRead, UploadContentCategory


class UploadModel(BaseOrmModel):
    __tablename__ = "uploads"

    id = Column(
        Integer,
        primary_key=True,
    )
    name = Column(
        Text,
        nullable=False,
    )

    owner_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True,
    )

    bucket = Column(
        Text,
        nullable=False,
    )

    object_key = Column(
        Text,
        nullable=False,
    )
    content_category = Column(
        Text,
        nullable=True,
        default=UploadContentCategory.UNKNOWN.value,
    )

    is_removed = Column(
        Boolean,
        nullable=False,
        default=False,
    )

    # Есть ли объект реально в бакете. NULL — не проверяли (или проверка
    # упала из-за сбоя S3: неизвестность не должна прятать рабочее фото),
    # False — объекта нет, запись клиентам не отдаётся.
    is_available = Column(
        Boolean,
        nullable=True,
        default=None,
    )

    @hybrid_property
    def is_displayable(self) -> bool:
        """Файл можно показывать: не удалён и (не проверен или точно есть)."""
        return not self.is_removed and self.is_available is not False

    @is_displayable.expression
    def is_displayable(cls):
        return and_(cls.is_removed.is_(False), cls.is_available.is_not(False))

    def to_read_model(self) -> UploadRead:
        return UploadRead(
            id=self.id,
            name=self.name,
            owner_id=self.owner_id,
            bucket=self.bucket,
            object_key=self.object_key,
            content_category=self.content_category,
            is_removed=self.is_removed,
            is_available=self.is_available,
            created_at=self.created_at.strftime(TIME_FORMAT),
            updated_at=self.updated_at.strftime(TIME_FORMAT)
        )
