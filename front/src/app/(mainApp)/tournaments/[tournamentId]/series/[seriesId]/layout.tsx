"use client";
import { Layout } from "antd";
import React from "react";
const { Content } = Layout;

/**
 * Общая оболочка страниц серии и матча. Отступы и вертикальное
 * центрирование задаёт сама страница (см. style.module.scss), поэтому
 * здесь не дублируем margin/padding.
 */
const SeriesLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => {
    return (
        <Layout>
            <Content
                style={{
                    width: "100%",
                    maxWidth: 1440,
                    margin: "0 auto",
                }}
            >
                {children}
            </Content>
        </Layout>
    );
};

export default SeriesLayout;
