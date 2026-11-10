import { notFound } from "next/navigation";
import { tournamentExists } from "@/shared/lib/tournamentExists";
import { TournamentPageClient } from "./TournamentPageClient";

// Проверяем существование турнира на каждом запросе: данные в БД меняются,
// а ответ API не должен кэшироваться.
export const dynamic = "force-dynamic";

type TournamentPageProps = {
    params: { tournamentId: string };
};

const TournamentPage = async ({ params }: TournamentPageProps) => {
    const exists = await tournamentExists(params.tournamentId);

    if (exists === false) {
        notFound();
    }

    return <TournamentPageClient tournamentId={params.tournamentId} />;
};

export default TournamentPage;
