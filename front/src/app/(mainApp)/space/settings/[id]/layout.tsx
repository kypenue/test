"use client";

import { Layout, Menu, type MenuProps, Spin, Button } from "antd";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowLeftOutlined,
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
    params: { id },
}: Readonly<{
    children: ReactNode;
    params: {
        id: string;
    };
}>) => {
    const router = useRouter();
    const [collapsed, setCollapsed] = useState(false);
    const { isOwner, isLoading } = useIsSpaceOwner(id);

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
        router.push(`/space/settings/${id}/${key}`);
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
                width={220}
                collapsedWidth={64}
                className={s.sider}
            >
                <div className={s.siderInner}>
                    <Menu
                        theme="dark"
                        mode="inline"
                        defaultSelectedKeys={[MANAGEMENT_KEY]}
                        selectedKeys={[MANAGEMENT_KEY]}
                        className={s.menu}
                        style={{ borderRight: 0 }}
                        items={menuItems}
                        onClick={handleMenuSelect}
                    />
                    <div className={s.siderFooter}>
                        <Button
                            href={`/space/${id}`}
                            icon={<ArrowLeftOutlined />}
                            size={"large"}
                            block={!collapsed}
                            className={s.backToSpace}
                        >
                            {!collapsed && "К пространству"}
                        </Button>
                    </div>
                </div>
            </Layout.Sider>
            <Layout className={s.content}>{children}</Layout>
        </Layout>
    );
};

export default SpaceSettingsLayout;
