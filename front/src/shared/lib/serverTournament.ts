type ServerTournament = {
    id: number;
    can_manage?: boolean | null;
};

/** Адрес API, доступный изнутри контейнера с фронтендом. */
const getServerApiBase = () => {
    const configured = process.env.INTERNAL_API_URL?.trim();
    if (configured) {
        return configured.replace(/\/+$/, "");
    }

    // В контейнерах (прод и тест) сервис API называется cuply,
    // а NEXT_PUBLIC_APP_URL смотрит наружу и изнутри недоступен.
    if (process.env.NODE_ENV === "production") {
        return "http://cuply:8000";
    }

    return (process.env.NEXT_PUBLIC_APP_URL ?? "https://cuply.pro").replace(
        /\/+$/,
        "",
    );
};

/**
 * Турнир для серверной проверки прав.
 *
 * `null` — пользователю нельзя (или турнир не существует), `undefined` —
 * проверить не удалось (API недоступен), тогда решение принимает клиент.
 */
export const fetchServerTournament = async (
    tournamentId: string,
    token: string,
): Promise<ServerTournament | null | undefined> => {
    const url = `${getServerApiBase()}/api/v1/tournaments/${encodeURIComponent(
        tournamentId,
    )}`;

    try {
        const response = await fetch(url, {
            method: "GET",
            headers: { authorization: `Bearer ${token}` },
            cache: "no-store",
        });

        if (!response.ok) {
            return null;
        }

        return (await response.json()) as ServerTournament;
    } catch {
        return undefined;
    }
};
