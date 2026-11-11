import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AUTH_COOKIE_NAME } from "@/shared/constants/auth";
import { fetchServerTournament } from "@/shared/lib/serverTournament";
import TournamentSettingsShell from "./SettingsShell";

/**
 * Серверная проверка прав на настройки турнира.
 *
 * Неавторизованный или пользователь без прав получает настоящий HTTP 404
 * (страница «не существует»), а не 200 с клиентским экраном. Проверка стоит
 * здесь, поэтому покрывает все вложенные страницы: управление, описание,
 * жалобы, модераторов, участников, команды, этапы и swiss-calculator.
 */
const TournamentSettingsLayout = async ({
    children,
    params: { tournamentId },
}: Readonly<{
    children: React.ReactNode;
    params: {
        tournamentId: string;
    };
}>) => {
    const token = cookies().get(AUTH_COOKIE_NAME)?.value;

    if (!token) {
        notFound();
    }

    const tournament = await fetchServerTournament(tournamentId, token);

    // null — API ответил 401/403/404; undefined — API недоступен,
    // в этом случае не превращаем временный сбой в 404 (см. SettingsShell).
    if (tournament === null) {
        notFound();
    }

    if (tournament && !tournament.can_manage) {
        notFound();
    }

    return (
        <TournamentSettingsShell tournamentId={tournamentId}>
            {children}
        </TournamentSettingsShell>
    );
};

export default TournamentSettingsLayout;
