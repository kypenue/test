"use client";

import { useGetCommunityByIdQuery } from "@/services/Communities/community";
import { useGetTournamentsQuery } from "@/services/Tournament/tournament";
import { CommunityTournamentsGrid } from "@/components/CommunityTournamentsGrid";

export interface CommunityPageProps {
    params: {
        id: string;
    };
}

const CommunityPage = ({ params: { id } }: CommunityPageProps) => {
    const { currentData: community } = useGetCommunityByIdQuery({
        communityId: id,
    });
    const { currentData: tournaments } = useGetTournamentsQuery(
        {
            community_id: community?.id,
        },
        { skip: !community?.id },
    );

    const tournamentsList = tournaments?.payload ?? [];

    return <CommunityTournamentsGrid tournaments={tournamentsList} />;
};

export default CommunityPage;
