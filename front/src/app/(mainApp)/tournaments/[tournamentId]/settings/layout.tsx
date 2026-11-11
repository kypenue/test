"use client";
import { Layout, Menu, MenuProps, Result, Spin, Tag, theme, Typography } from "antd";
import React, { useMemo, useState } from "react";
import Sider from "antd/es/layout/Sider";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { menuItems } from "@/app/(mainApp)/tournaments/[tournamentId]/settings/menuItems";
import { useSelectedMenu } from "@/shared/hooks/useSelectedMenu";
import { useRouter } from "next/navigation";
import { AuthRequiredPrompt } from "@/components/AuthRequiredPrompt";
import s from "./style.module.scss";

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

    // Настройки турнира — служебный раздел: без авторизации и без прав
    // организатора/модератора турнира (или админа сайта) он недоступен.
    if (!user) {
        return (
            <Layout style={{ padding: 24 }}>
                <AuthRequiredPrompt text="Чтобы открыть настройки турнира, необходимо" />
            </Layout>
        );
    }

    if (!tournament?.can_manage) {
        return (
            <Layout style={{ padding: 24 }}>
                <Result
                    status="403"
                    title="403"
                    subTitle="У вас нет прав для управления этим турниром."
                />
            </Layout>
        );
    }

    return (
        <Layout>
            <Sider
                collapsible={true}
                width={200}
                style={{ background: colorBgContainer }}
            >
                <Typography.Title
                    style={{
                        textAlign: "center",
                        padding: "24px 0 12px",
                    }}
                    level={4}
                >
                    {tournament.name}
                    <br />
                    {tournament.community ? (
                        <Tag color={"cyan"}>турнир</Tag>
                    ) : (
                        <Tag color={"yellow"} className={s.tag}>
                            турнир персональный
                        </Tag>
                    )}
                </Typography.Title>

                <Menu
                    mode="inline"
                    defaultSelectedKeys={[selectedMenu]}
                    selectedKeys={[selectedMenu]}
                    style={{ height: "100%", borderRight: 0 }}
                    items={availableMenuItems}
                    onClick={handleMenuSelect}
                />
            </Sider>{" "}
            <Layout
                style={{
                    margin: 24,
                }}
            >
                {children}
            </Layout>
        </Layout>
    );
};

export default TournamentSettingsLayout;
