"use client";
import { Layout } from "antd";
import React from "react";
import PanelMenu from "@/components/PanelMenu";

import s from "./layout.module.scss";

const { Content } = Layout;

const PanelLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => {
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
