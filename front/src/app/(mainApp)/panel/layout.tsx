"use client";
import { Layout } from "antd";
import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import PanelMenu from "@/components/PanelMenu";

import s from "./layout.module.scss";

const { Content } = Layout;

const PanelLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => {
    const pathname = usePathname();

    // /panel — отдельный раздел. При переходе в него (и между его
    // страницами) всегда показываем начало страницы, а не позицию,
    // оставшуюся от предыдущей страницы.
    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }, [pathname]);

    return (
        <Layout className={s.panel}>
            <PanelMenu />
            <Layout className={s.contentLayout}>
                <Content className={s.content}>{children}</Content>
            </Layout>
        </Layout>
    );
};

export default PanelLayout;
