"""Нормализация и проверка ссылок на соцсети в профиле пользователя.

Правила совпадают с фронтендом (front/src/shared/lib/socialLinks.ts):

* если схема не указана, подставляется ``https://``;
* адрес должен содержать настоящее доменное имя;
* Twitch и YouTube принимаются только как ссылки на канал, а не на
  видео/клип/шортс;
* в профиле можно хранить не больше пяти ссылок.
"""
import re
from urllib.parse import parse_qs, urlsplit, urlunsplit

SOCIAL_LINKS_LIMIT = 5
ABOUT_MAX_LENGTH = 500

# Метка домена: буквы/цифры, внутри допустим дефис, но не в начале и не в конце.
_DOMAIN_LABEL = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")
_SCHEME = re.compile(r"^[a-z][a-z0-9+.-]*://", re.IGNORECASE)

_TWITCH_HOSTS = {"twitch.tv", "www.twitch.tv", "m.twitch.tv"}
_TWITCH_RESERVED = {
    "videos",
    "video",
    "directory",
    "p",
    "settings",
    "subscriptions",
    "inventory",
    "wallet",
    "drops",
    "search",
    "team",
    "downloads",
    "jobs",
    "turbo",
    "store",
    "collections",
}

_YOUTUBE_HOSTS = {
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
}
_YOUTUBE_RESERVED = {
    "watch",
    "shorts",
    "embed",
    "clip",
    "clips",
    "live",
    "playlist",
    "results",
    "feed",
    "hashtag",
    "about",
    "account",
    "premium",
    "music",
    "gaming",
    "kids",
    "trending",
    "upload",
    "signin",
    "logout",
    "redirect",
    "oembed",
    "attribution_link",
}

TWITCH_CHANNEL_ERROR = (
    "Twitch и YouTube принимаются только как ссылки на канал."
)
YOUTUBE_CHANNEL_ERROR = (
    "Twitch и YouTube принимаются только как ссылки на канал."
)


def _normalize_host(host: str) -> str | None:
    """Проверить, что host — доменное имя, и вернуть его в нижнем регистре."""
    host = (host or "").strip().lower().rstrip(".")
    labels = host.split(".")
    if len(labels) < 2:
        return None
    if any(not _DOMAIN_LABEL.match(label) for label in labels):
        return None
    # Последняя метка не может быть чисто цифровой (иначе это IP-адрес).
    if not re.search(r"[a-z]", labels[-1]):
        return None
    return host


def _is_twitch(host: str) -> bool:
    return host == "twitch.tv" or host.endswith(".twitch.tv")


def _is_youtube(host: str) -> bool:
    return (
        host in {"youtube.com", "youtu.be"}
        or host.endswith(".youtube.com")
        or host.endswith(".youtu.be")
    )


def _validate_twitch(host: str, path: str) -> None:
    if host not in _TWITCH_HOSTS:
        raise ValueError(TWITCH_CHANNEL_ERROR)
    first = path.strip("/").split("/")[0].lower()
    if not first or first in _TWITCH_RESERVED or first.startswith("clip"):
        raise ValueError(TWITCH_CHANNEL_ERROR)


def _validate_youtube(host: str, path: str, query: str) -> None:
    if host == "youtu.be" or host not in _YOUTUBE_HOSTS:
        raise ValueError(YOUTUBE_CHANNEL_ERROR)
    segments = [segment for segment in path.split("/") if segment]
    first = segments[0].lower() if segments else ""
    if not first or first in _YOUTUBE_RESERVED:
        raise ValueError(YOUTUBE_CHANNEL_ERROR)
    if "v" in parse_qs(query):
        raise ValueError(YOUTUBE_CHANNEL_ERROR)


def normalize_social_link(value: str) -> str:
    """Привести ссылку к каноничному виду и проверить её.

    :raises ValueError: если это не доменное имя или ссылка ведёт не на
        канал Twitch/YouTube.
    """
    raw = (value or "").strip()
    if not raw:
        raise ValueError("Укажите ссылку")

    if raw.startswith("@"):
        nickname = raw[1:].strip()
        if not nickname or re.search(r"[\s/]", nickname):
            raise ValueError(
                "Укажите корректный никнейм Telegram, например @nickname"
            )
        raw = f"https://t.me/{nickname}"

    if not _SCHEME.match(raw):
        raw = f"https://{raw}"

    parts = urlsplit(raw)
    scheme = parts.scheme.lower()
    if scheme not in {"http", "https"}:
        raise ValueError("Ссылка должна начинаться с http:// или https://")

    host = _normalize_host(parts.hostname or "")
    if host is None:
        raise ValueError(
            "Укажите корректное доменное имя, например example.com"
        )

    path = re.sub(r"/+$", "", parts.path)
    if _is_twitch(host):
        _validate_twitch(host, path)
    if _is_youtube(host):
        _validate_youtube(host, path, parts.query)

    try:
        port = parts.port
    except ValueError:
        raise ValueError("Некорректный порт в ссылке") from None

    netloc = host if port is None else f"{host}:{port}"
    return urlunsplit((scheme, netloc, path, parts.query, ""))


def normalize_social_links(values: list[str]) -> list[str]:
    """Проверить и нормализовать список ссылок, сохранив порядок."""
    if len(values) > SOCIAL_LINKS_LIMIT:
        raise ValueError(f"Можно добавить до {SOCIAL_LINKS_LIMIT} ссылок")

    result: list[str] = []
    for value in values:
        link = normalize_social_link(value)
        if link in result:
            raise ValueError("Ссылки не должны повторяться")
        result.append(link)
    return result


def normalize_about(value: str | None) -> str | None:
    """Убрать лишние пробелы по краям, пустую строку превратить в None."""
    if value is None:
        return None
    value = value.strip()
    if len(value) > ABOUT_MAX_LENGTH:
        raise ValueError(
            f"Информация о себе не должна превышать {ABOUT_MAX_LENGTH} символов"
        )
    return value or None
