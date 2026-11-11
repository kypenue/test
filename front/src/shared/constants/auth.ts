/**
 * Cookie-сессия для серверных проверок.
 *
 * Токен по-прежнему живёт в localStorage и уходит в API заголовком
 * Authorization, а эта cookie нужна только Next.js-серверу: без неё он не
 * может отдать настоящий HTTP 404 на страницах настроек турнира.
 * Cookie httpOnly, поэтому из JS её не читаем — только пишем/удаляем
 * через внутренний route handler.
 */
export const AUTH_COOKIE_NAME = "cuply_auth";

/** Внутренний путь Next.js. Не /api: на проде /api проксируется в бэкенд. */
export const AUTH_SESSION_PATH = "/auth-session";

/** Столько же, сколько живёт access-токен с запасом. */
export const AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
