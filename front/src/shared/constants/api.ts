/**
 * База API для браузера.
 *
 * `NEXT_PUBLIC_API_BASE_URL` задаёт её явно (на тесте — относительный
 * `/api/v1`, чтобы запросы шли на тот же origin, с которого открыт фронт,
 * и работали с телефона через один SSH-туннель). Если переменная не задана,
 * используем абсолютный адрес приложения — как на проде.
 */
const explicitBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
const appUrl = process.env.NEXT_PUBLIC_APP_URL;

export const API = {
    baseUrl:
        explicitBaseUrl ||
        (appUrl ? `${appUrl}/api/v1` : "https://cuply.pro/api/v1"),
};
