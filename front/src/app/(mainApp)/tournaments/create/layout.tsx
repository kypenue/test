"use client";
import { Layout } from "antd";
import React from "react";
import { ContentCard } from "@/components/ContentCard";

const TournamentCreationLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => {
    return (
        <Layout>
            <ContentCard
                title={"Создание турнира"}
                titleFontSize={21}
                // Страница создания занимает весь экран, поэтому футер
                // остаётся ниже области просмотра.
                style={{
                    minHeight: "calc(100vh - var(--cuply-header-height))",
                }}
            >
                {children}
            </ContentCard>
        </Layout>
    );
};

export default TournamentCreationLayout;
