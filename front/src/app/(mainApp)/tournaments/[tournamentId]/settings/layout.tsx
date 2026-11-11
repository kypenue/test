"use client";
import { Button, Layout, Menu, MenuProps, Spin, Tooltip, theme } from "antd";
import React, { useMemo, useState } from "react";
import Sider from "antd/es/layout/Sider";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { menuItems } from "@/app/(mainApp)/tournaments/[tournamentId]/settings/menuItems";
import { useSelectedMenu } from "@/shared/hooks/useSelectedMenu";
import { useRouter } from "next/navigation";
import { NotFoundView } from "@/components/NotFoundView";
import s from "./style.module.scss";

const SidebarToggleIcon = () => (
    <svg
        viewBox="0 0 24 24"
        width="1em"
        height="1em"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <rect x="3.25" y="3.75" width="17.5" height="16.5" rx="3.25" />
        <path d="M9.25 3.75v16.5" />
    </svg>
);

const TournamentSettingsLayout = ({
    children,
    params: { tournamentId },
}: Readonly<{
    children: React.ReactNode;
    params: {
        tournamentId: string;
    };
}>) => {
    const router = useRouter();
    const [collapsed, setCollapsed] = useState(false);
    const { currentData: user, isLoading: isUserLoading } =
        useGetCurrentUserQuery();
    const { currentData: tournament, isLoading: isTournamentLoading } =
        useGetTournamentByIdQuery({
            id: tournamentId,
        });
    const availableMenuItems = useMemo(() => {
        if (tournament) {
            const isTeamsAvailable = tournament.teams_used;
            return menuItems.filter((menuItem) => {
                if (menuItem.key === "teams" && !isTeamsAvailable) {
                    return false;
                }
                return true;
            });
        }
        return [];
    }, [tournament]);
    const defaultSelectedMenu = useSelectedMenu(availableMenuItems);
    const [selectedMenu, setSelectedMenu] =
        useState<string>(defaultSelectedMenu);
    const {
        token: { colorBgContainer },
    } = theme.useToken();

    const handleMenuSelect: MenuProps["onClick"] = ({ key, keyPath }) => {
        const pagePath = `/tournaments/${tournamentId}/settings/`;
        const path = keyPath.reverse().join("/");
        router.push(`${pagePath}/${path}`);
        setSelectedMenu(key);
    };

    if (isUserLoading || isTournamentLoading) {
        return (
            <Layout style={{ padding: 24 }}>
                <Spin />
            </Layout>
        );
    }

    // Настройки турнира — служебный раздел. Для всех, у кого нет прав
    // (в том числе для неавторизованных), показываем 404 и не раскрываем,
    // что страница вообще существует.
    if (!user || !tournament?.can_manage) {
        return <NotFoundView />;
    }

    return (
        <Layout className={s.settingsLayout}>
            <Sider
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
                    <div className={s.toggleWrap}>
                        <Tooltip
                            title={
                                collapsed
                                    ? "Развернуть меню"
                                    : "Свернуть меню"
                            }
                            placement="right"
                        >
                            <Button
                                type="text"
                                className={s.toggle}
                                icon={<SidebarToggleIcon />}
                                onClick={() => setCollapsed((value) => !value)}
                                aria-label={
                                    collapsed
                                        ? "Развернуть меню"
                                        : "Свернуть меню"
                                }
                            />
                        </Tooltip>
                    </div>
                    <Menu
                        mode="inline"
                        defaultSelectedKeys={[selectedMenu]}
                        selectedKeys={[selectedMenu]}
                        className={s.menu}
                        style={{ borderRight: 0 }}
                        items={availableMenuItems}
                        onClick={handleMenuSelect}
                    />
                </div>
            </Sider>
            <Layout className={s.content}>{children}</Layout>
        </Layout>
    );
};

export default TournamentSettingsLayout;
