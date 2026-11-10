import React from "react";
import { notFound } from "next/navigation";
import { tournamentExists } from "@/shared/lib/tournamentExists";
import { TournamentLayoutClient } from "./TournamentLayoutClient";

// Проверяем турнир на каждом запросе: данные в БД меняются.
export const dynamic = "force-dynamic";

type TournamentLayoutProps = Readonly<{
    children: React.ReactNode;
    params: { tournamentId: string };
}>;

const TournamentLayout = async ({
    children,
    params,
}: TournamentLayoutProps) => {
    const exists = await tournamentExists(params.tournamentId);

    if (exists === false) {
        notFound();
    }

    return (
        <TournamentLayoutClient>{children}</TournamentLayoutClient>
    );
};

export default TournamentLayout;
