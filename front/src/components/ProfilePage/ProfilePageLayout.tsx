"use client";

import { Layout } from "antd";
import React from "react";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";

const { Content } = Layout;

/** Общая оболочка публичного профиля: /{nickname} и /user/{id}. */
export const ProfilePageLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => {
    const breakpoints = useBreakpoint();
    return (
        <Layout>
            <Content
                style={{
                    margin: breakpoints.xs ? "8px auto" : "24px auto",
                    padding: breakpoints.xs ? 8 : 24,
                    width: "100%",
                    maxWidth: 1120,
                    // Профиль занимает весь экран: футер остаётся ниже
                    // области просмотра, и до него нужно прокрутить страницу.
                    minHeight: `calc(100vh - var(--cuply-header-height) - ${
                        breakpoints.xs ? 16 : 48
                    }px)`,
                }}
            >
                {children}
            </Content>
        </Layout>
    );
};
