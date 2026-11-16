"use client";

import { Button, Layout, Menu, MenuProps, Spin } from "antd";
import React, { useMemo, useState } from "react";
import Sider from "antd/es/layout/Sider";
import {
    ArrowLeftOutlined,
    MenuFoldOutlined,
    MenuUnfoldOutlined,
} from "@ant-design/icons";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useToken } from "@/shared/hooks/useToken";
import { menuItems } from "@/app/(mainApp)/tournaments/[tournamentId]/settings/menuItems";
import { useSelectedMenu } from "@/shared/hooks/useSelectedMenu";
import { usePathname, useRouter } from "next/navigation";
import { NotFoundView } from "@/components/NotFoundView";
import s from "./style.module.scss";

const COLLAPSE_KEY = "__collapse";

const TournamentSettingsShell = ({
    children,
    tournamentId,
}: Readonly<{
    children: React.ReactNode;
    tournamentId: string;
}>) => {
    const router = useRouter();
    const pathname = usePathname();
    const [collapsed, setCollapsed] = useState(false);
    // Токен читается из localStorage только после монтирования. Пока это
    // не произошло, useGetCurrentUserQuery пропускает запрос, и без проверки
    // isInitialized оболочка на один кадр решала, что пользователя нет, и
    // показывала 404 поверх уже прошедшей серверную проверку страницы.
    const { isInitialized } = useToken();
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

    const handleMenuSelect: MenuProps["onClick"] = ({ key, keyPath }) => {
        if (key === COLLAPSE_KEY) {
            setCollapsed((value) => !value);
            return;
        }
        const pagePath = `/tournaments/${tournamentId}/settings/`;
        const path = keyPath.reverse().join("/");
        router.push(`${pagePath}/${path}`);
        setSelectedMenu(key);
    };

    if (!isInitialized || isUserLoading || isTournamentLoading) {
        return (
            <Layout style={{ padding: 24 }}>
                <Spin />
            </Layout>
        );
    }

    // Настройки турнира — служебный раздел. Для всех, у кого нет прав
    // (в том числе для неавторизованных), показываем 404 и не раскрываем,
    // что страница вообще существует. Основная проверка — на сервере
    // (см. layout.tsx), здесь она повторяется для клиентских переходов
    // и протухшей сессии.
    if (!user || !tournament?.can_manage) {
        return <NotFoundView />;
    }

    // «Описание» — редактор, ему нужен обычный поток документа с футером.
    // Остальные вкладки занимают окно целиком, чтобы футер ушёл за край.
    const isDescriptionPage = Boolean(
        pathname?.includes("/settings/description"),
    );

    return (
        <Layout
            className={`${s.settingsLayout} ${isDescriptionPage ? "" : s.fill}`}
        >
            <Sider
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
                        defaultSelectedKeys={[selectedMenu]}
                        selectedKeys={[selectedMenu]}
                        className={s.menu}
                        style={{ borderRight: 0 }}
                        items={[
                            ...availableMenuItems,
                            {
                                key: COLLAPSE_KEY,
                                icon: collapsed ? (
                                    <MenuUnfoldOutlined />
                                ) : (
                                    <MenuFoldOutlined />
                                ),
                                label: "Свернуть",
                            },
                        ]}
                        onClick={handleMenuSelect}
                    />
                    <div className={s.siderFooter}>
                        <Button
                            href={`/tournaments/${tournamentId}`}
                            icon={<ArrowLeftOutlined />}
                            size="large"
                            block={!collapsed}
                            className={s.backToTournament}
                        >
                            {!collapsed && "К турниру"}
                        </Button>
                    </div>
                </div>
            </Sider>
            <Layout className={s.content}>{children}</Layout>
        </Layout>
    );
};

export default TournamentSettingsShell;
