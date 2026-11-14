"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spin } from "antd";
import { useGetCommunityByIdQuery } from "@/services/Communities/community";

/**
 * Старые ссылки на настройки пространства: /s/settings/{uuid|slug}.
 */
const LegacySpaceSettingsRedirect = ({
    params: { slug },
}: {
    params: { slug: string };
}) => {
    const router = useRouter();
    const { currentData, isError } = useGetCommunityByIdQuery({
        communityId: slug,
    });

    useEffect(() => {
        if (currentData?.number) {
            router.replace(
                `/space/settings/${currentData.number}/description`,
            );
        } else if (isError) {
            router.replace("/s");
        }
    }, [currentData?.number, isError, router]);

    return (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
            <Spin />
        </div>
    );
};

export default LegacySpaceSettingsRedirect;
