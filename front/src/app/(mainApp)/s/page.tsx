"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spin } from "antd";

/** Старый адрес списка пространств: /s → /spaces. */
const SpacesLegacyPage = () => {
    const router = useRouter();

    useEffect(() => {
        router.replace("/spaces");
    }, [router]);

    return (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
            <Spin size="large" />
        </div>
    );
};

export default SpacesLegacyPage;
