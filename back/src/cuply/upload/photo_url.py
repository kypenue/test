"""URL профильного фото.

Клиент не должен выяснять наличие фото запросом и 404: если URL не пришёл,
он сразу рисует плейсхолдер. URL строится на бэкенде из записи в uploads,
у которой файл действительно есть в бакете.
"""

# Публичный путь, одинаковый во всех контурах: nginx проксирует /api на
# бэкенд, поэтому URL same-origin и не зависит от адреса API на фронте.
PROFILE_PHOTO_PATH = "/api/v1/uploads/files/profile-photo"


def profile_photo_url(owner_id: int, upload) -> str | None:
    """
    URL аватара или None, если фото нет.

    `v` — версия из updated_at загрузки. Ключ объекта новый при каждой
    загрузке, но браузер кэширует по URL: без версии после смены фото
    пользователь видел бы старую аватарку из кэша.
    """
    if upload is None:
        return None
    updated_at = getattr(upload, "updated_at", None)
    version = int(updated_at.timestamp()) if updated_at else 0
    return f"{PROFILE_PHOTO_PATH}/{owner_id}?v={version}"


def photo_owner_ids(items, attr: str = "id") -> set:
    """
    Уникальные owner_id из разнородной коллекции схем.

    Принимает и сами схемы пользователя, и схемы, в которых пользователь
    вложен на произвольную глубину (серия -> gamer1 -> user). Обходит все
    поля pydantic-моделей и берёт id только у схем с полем photo_url,
    чтобы id игрового аккаунта не совпал с id другого пользователя.
    """
    ids = set()

    def visit(obj, depth: int):
        # Схемы бывают вложенными глубоко: раунд -> группа -> серия ->
        # участник -> аккаунт -> пользователь (6 уровней). Ограничение с
        # запасом, чтобы не потерять photo_url в таких ответах.
        if obj is None or depth > 8:
            return
        if isinstance(obj, (list, tuple)):
            for item in obj:
                visit(item, depth)
            return
        fields = getattr(type(obj), "model_fields", {})
        if "photo_url" in fields:
            value = getattr(obj, attr, None)
            if isinstance(value, int):
                ids.add(value)
            return
        for name in fields:
            visit(getattr(obj, name, None), depth + 1)

    visit(items, 0)
    return ids


def apply_photo_urls(items, photos: dict) -> object:
    """
    Рекурсивно проставить photo_url всем схемам пользователя в дереве схем.

    Работает с одним деревом (DTO матча, серии, списка участников) и не
    зависит от того, насколько глубоко вложен пользователь.
    """

    def visit(obj, depth: int):
        # См. photo_owner_ids: глубина должна совпадать, иначе id соберём,
        # а photo_url не проставим.
        if obj is None or depth > 8:
            return obj
        if isinstance(obj, (list, tuple)):
            for item in obj:
                visit(item, depth)
            return obj

        # Схема пользователя — та, у которой есть id и поле photo_url.
        if "photo_url" in getattr(type(obj), "model_fields", {}):
            owner_id = getattr(obj, "id", None)
            if isinstance(owner_id, int):
                obj.photo_url = profile_photo_url(owner_id, photos.get(owner_id))
                return obj

        for name in list(getattr(type(obj), "model_fields", {}).keys()):
            visit(getattr(obj, name, None), depth + 1)
        return obj

    return visit(items, 0)
