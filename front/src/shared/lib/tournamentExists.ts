import { cache } from "react";

/**
 * Серверная проверка существования турнира.
 *
 * Нужна, чтобы отдавать настоящий HTTP 404 для несуществующих турниров:
 * страница турнира — клиентский компонент, поэтому сама по себе она всегда
 * отвечает 200 и рисует пустой каркас.
 *
 * Внутри docker-сети API доступен по имени сервиса `cuply` (и в проде, и в
 * тесте), поэтому по умолчанию используем его, а не публичный домен.
 * Переопределяется переменной окружения INTERNAL_API_URL.
 */
const INTERNAL_API_URL =
    process.env.INTERNAL_API_URL || "http://cuply:8000/api/v1";

const REQUEST_TIMEOUT_MS = 3000;

/**
 * Postgres/API не переваривает id больше int32 и отвечает 500. Такие id
 * заведомо не существуют, поэтому сразу считаем их отсутствующими.
 */
const MAX_TOURNAMENT_ID = 2_147_483_647;

/**
 * true  — турнир существует;
 * false — турнира нет (или id некорректный), нужно показать 404;
 * null  — проверить не удалось (API недоступен/ошибка), 404 не форсируем.
 *
 * Обёрнута в React cache: если проверку вызывают и layout, и page в рамках
 * одного запроса, к API уйдёт только один запрос.
 */
export const tournamentExists = cache(
    async (tournamentId: string): Promise<boolean | null> => {
        const numericId = Number(tournamentId);

        if (
            !/^\d+$/.test(tournamentId) ||
            !Number.isSafeInteger(numericId) ||
            numericId < 1 ||
            numericId > MAX_TOURNAMENT_ID
        ) {
            return false;
        }

        const controller = new AbortController();
        const timeout = setTimeout(
            () => controller.abort(),
            REQUEST_TIMEOUT_MS,
        );

        try {
            const response = await fetch(
                `${INTERNAL_API_URL}/tournaments/${encodeURIComponent(tournamentId)}`,
                {
                    method: "GET",
                    headers: { Accept: "application/json" },
                    cache: "no-store",
                    signal: controller.signal,
                },
            );

            // 404 — турнира нет; 422 — id не подходит под схему API.
            if (response.status === 404 || response.status === 422) {
                return false;
            }

            return response.ok ? true : null;
        } catch {
            // Таймаут, DNS, сеть — не мешаем странице отрисоваться.
            return null;
        } finally {
            clearTimeout(timeout);
        }
    },
);
