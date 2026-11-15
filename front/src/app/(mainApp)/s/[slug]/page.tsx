"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spin } from "antd";
import { useGetCommunityByIdQuery } from "@/services/Communities/community";

/**
 * Старые ссылки на пространства имели вид /s/{uuid} или /s/{slug}.
 * Оставляем их рабочими: находим пространство и переходим на короткий
 * адрес /space/{number}.
 */
const LegacySpaceRedirect = ({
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
            router.replace(`/space/${currentData.number}`);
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

export default LegacySpaceRedirect;
