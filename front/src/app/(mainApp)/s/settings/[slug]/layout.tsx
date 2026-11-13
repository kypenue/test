"use client";

import { Layout, Menu, type MenuProps, Spin, theme } from "antd";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
    MenuFoldOutlined,
    MenuUnfoldOutlined,
    ToolOutlined,
} from "@ant-design/icons";
import { useIsSpaceOwner } from "@/shared/hooks/useIsSpaceOwner";
import s from "./style.module.scss";

const COLLAPSE_KEY = "__collapse";
const MANAGEMENT_KEY = "description";

const SpaceSettingsLayout = ({
    children,
    params: { slug },
}: Readonly<{
    children: ReactNode;
    params: {
        slug: string;
    };
}>) => {
    const router = useRouter();
    const [collapsed, setCollapsed] = useState(false);
    const { isOwner, isLoading } = useIsSpaceOwner(slug);
    const {
        token: { colorBgContainer },
    } = theme.useToken();

    const menuItems = useMemo(
        () => [
            {
                key: MANAGEMENT_KEY,
                icon: <ToolOutlined />,
                label: "Управление",
            },
            {
                key: COLLAPSE_KEY,
                icon: collapsed ? (
                    <MenuUnfoldOutlined />
                ) : (
                    <MenuFoldOutlined />
                ),
                label: "Свернуть",
            },
        ],
        [collapsed],
    );

    const handleMenuSelect: MenuProps["onClick"] = ({ key }) => {
        if (key === COLLAPSE_KEY) {
            setCollapsed((value) => !value);
            return;
        }
        router.push(`/s/settings/${slug}/${key}`);
    };

    useEffect(() => {
        if (!isLoading && !isOwner) {
            router.replace("/s");
        }
    }, [isLoading, isOwner, router]);

    if (isLoading) {
        return (
            <Layout style={{ padding: 24 }}>
                <Spin />
            </Layout>
        );
    }

    if (!isOwner) {
        return null;
    }

    return (
        <Layout className={`${s.settingsLayout} ${s.fill}`}>
            <Layout.Sider
                collapsible={true}
                collapsed={collapsed}
                onCollapse={setCollapsed}
                trigger={null}
                width={200}
                collapsedWidth={64}
                className={s.sider}
                style={{ background: colorBgContainer }}
            >
                <div className={s.siderInner}>
                    <Menu
                        mode="inline"
                        defaultSelectedKeys={[MANAGEMENT_KEY]}
                        selectedKeys={[MANAGEMENT_KEY]}
                        className={s.menu}
                        style={{ borderRight: 0 }}
                        items={menuItems}
                        onClick={handleMenuSelect}
                    />
                </div>
            </Layout.Sider>
            <Layout className={s.content}>{children}</Layout>
        </Layout>
    );
};

export default SpaceSettingsLayout;
