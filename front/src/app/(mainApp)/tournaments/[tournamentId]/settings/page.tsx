"use client";

import { ActiveItem } from "@/components/TournamentsItem";
import React from "react";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import { Spin } from "antd";
import { TournamentImagesSettings } from "@/components/TournamentImagesSettings";

const TournamentSettingsPage = ({
    params: { tournamentId },
}: Readonly<{
    params: {
        tournamentId: string;
    };
}>) => {
    const { currentData: tournament } = useGetTournamentByIdQuery({
        id: tournamentId,
    });
    return (
        <div
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
            {tournament ? (
                <>
                    <ActiveItem
                        isStagesStepperVisible={true}
                        tournament={tournament}
                    />
                    <TournamentImagesSettings
                        tournamentId={tournament.id}
                        coverImage={tournament.cover_image}
                        headerImage={tournament.header_image}
                    />
                </>
            ) : (
                <Spin />
            )}
        </div>
    );
};

export default TournamentSettingsPage;
