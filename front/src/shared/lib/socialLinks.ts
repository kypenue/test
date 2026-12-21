/**
 * Ссылки на соцсети в профиле: общие правила для валидации и иконок.
 *
 * Те же правила продублированы на бэкенде
 * (back/src/cuply/auth/social_links.py), чтобы ссылку нельзя было
 * сохранить в обход интерфейса.
 */

export const SOCIAL_LINKS_LIMIT = 5;
export const ABOUT_MAX_LENGTH = 500;

export type SocialNetwork =
    | "telegram"
    | "twitch"
    | "youtube"
    | "vk"
    | "max"
    | "web";

const DOMAIN_LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const DOMAIN_RE = new RegExp(`^(?:${DOMAIN_LABEL}\\.)+${DOMAIN_LABEL}$`, "i");
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i;

const TWITCH_HOSTS = ["twitch.tv", "www.twitch.tv", "m.twitch.tv"];
const TWITCH_RESERVED = new Set([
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
]);

const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com"];
const YOUTUBE_RESERVED = new Set([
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
]);

export const TWITCH_CHANNEL_ERROR =
    "Twitch и YouTube принимаются только как ссылки на канал.";
export const YOUTUBE_CHANNEL_ERROR =
    "Twitch и YouTube принимаются только как ссылки на канал.";

/** Добавить https://, если пользователь ввёл адрес без схемы. */
export function normalizeSocialUrl(raw: string): string {
    let value = (raw ?? "").trim();
    if (!value) return "";
    if (/^@[^\s/]+$/.test(value)) {
        return `https://t.me/${value.slice(1)}`;
    }
    if (!SCHEME_RE.test(value)) {
        value = `https://${value}`;
    }
    try {
        const url = new URL(value);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
            return value;
        }
        const path = url.pathname.replace(/\/+$/, "");
        return `${url.protocol}//${url.host}${path}${url.search}`;
    } catch {
        return value;
    }
}

function isTwitchHost(host: string) {
    return host === "twitch.tv" || host.endsWith(".twitch.tv");
}

function isYoutubeHost(host: string) {
    return (
        host === "youtube.com" ||
        host === "youtu.be" ||
        host.endsWith(".youtube.com") ||
        host.endsWith(".youtu.be")
    );
}

function parseLink(raw: string): URL | null {
    try {
        const url = new URL(normalizeSocialUrl(raw));
        if (url.protocol !== "http:" && url.protocol !== "https:") {
            return null;
        }
        return url;
    } catch {
        return null;
    }
}

/**
 * Проверить ссылку. Возвращает текст ошибки или null, если всё в порядке.
 * Пустая строка ошибкой не считается — это просто незаполненное поле.
 */
export function validateSocialUrl(raw: string): string | null {
    const value = (raw ?? "").trim();
    if (!value) return null;

    if (value.startsWith("@")) {
        const nickname = value.slice(1).trim();
        if (!nickname || /[\s/]/.test(nickname)) {
            return "Укажите корректный никнейм Telegram, например @nickname";
        }
        return null;
    }

    const url = parseLink(value);
    if (!url) {
        return "Укажите корректное доменное имя, например example.com";
    }

    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    if (
        !host.includes(".") ||
        !DOMAIN_RE.test(host) ||
        !/[a-z]/i.test(host.split(".").pop() ?? "")
    ) {
        return "Укажите корректное доменное имя, например example.com";
    }

    const pathname = url.pathname.replace(/\/+$/, "");

    if (isTwitchHost(host)) {
        if (!TWITCH_HOSTS.includes(host)) {
            return TWITCH_CHANNEL_ERROR;
        }
        const first = pathname.split("/").filter(Boolean)[0]?.toLowerCase();
        if (!first || TWITCH_RESERVED.has(first) || first.startsWith("clip")) {
            return TWITCH_CHANNEL_ERROR;
        }
    }

    if (isYoutubeHost(host)) {
        if (host === "youtu.be" || !YOUTUBE_HOSTS.includes(host)) {
            return YOUTUBE_CHANNEL_ERROR;
        }
        const first = pathname.split("/").filter(Boolean)[0]?.toLowerCase();
        if (!first || YOUTUBE_RESERVED.has(first) || url.searchParams.has("v")) {
            return YOUTUBE_CHANNEL_ERROR;
        }
    }

    return null;
}

/** Определить соцсеть по домену — для подбора иконки и подписи. */
export function getSocialNetwork(url: string): SocialNetwork {
    const parsed = parseLink(url);
    const host = (parsed?.hostname ?? "").toLowerCase().replace(/\.$/, "");

    if (host === "t.me" || host === "telegram.me") return "telegram";
    if (isTwitchHost(host)) return "twitch";
    if (isYoutubeHost(host)) return "youtube";
    if (
        host === "vk.com" ||
        host === "vk.ru" ||
        host.endsWith(".vk.com") ||
        host.endsWith(".vk.ru")
    ) {
        return "vk";
    }
    if (host === "max.ru" || host.endsWith(".max.ru")) return "max";
    return "web";
}

export function getSocialNetworkLabel(url: string): string {
    switch (getSocialNetwork(url)) {
        case "telegram":
            return "Telegram";
        case "twitch":
            return "Twitch";
        case "youtube":
            return "YouTube";
        case "vk":
            return "VK";
        case "max":
            return "MAX";
        default: {
            const parsed = parseLink(url);
            return parsed?.hostname.replace(/^www\./, "") ?? "Ссылка";
        }
    }
}
