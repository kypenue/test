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
 * true  — турнир существует;
 * false — турнира нет (или id некорректный), нужно показать 404;
 * null  — проверить не удалось (API недоступен/ошибка), 404 не форсируем.
 */
export const tournamentExists = async (
    tournamentId: string,
): Promise<boolean | null> => {
    if (!/^\d+$/.test(tournamentId)) {
        return false;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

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
};
