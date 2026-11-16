"use client";
import {
    Button,
    Col,
    Divider,
    Drawer,
    Layout,
    Menu,
    Row,
    theme,
} from "antd";
import React, { useEffect, useState } from "react";
import { MenuOutlined } from "@ant-design/icons";
import { useSelectedMenu } from "@/shared/hooks/useSelectedMenu";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useHeaderProfile } from "@/shared/hooks/useHeaderProfile";
import { UserAvatar } from "@/components/UserAvatar";
import { profileMenuItemsUtil } from "@/components/HeaderMenu";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";
import s from "./style.module.scss";

const PanelMenu = () => {
    const [menuItems, setMenuItems] = useState(profileMenuItemsUtil);
    const { currentData: user } = useGetCurrentUserQuery();
    const { logout } = useHeaderProfile();
    const selectedMenu = useSelectedMenu(menuItems);
    const breakpoint = useBreakpoint();
    const { token } = theme.useToken();
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

    useEffect(() => {
        if (profileMenuItemsUtil) {
            setMenuItems([...profileMenuItemsUtil]);
        }
    }, [user]);

    const closeDrawer = () => setIsDrawerOpen(false);

    const menuContent = (
        <>
            <Row
                style={{ marginLeft: 8, marginTop: 24 }}
                align={"middle"}
                gutter={8}
            >
                <Col>
                    <UserAvatar photo={user?.photo_url} size={44} />
                </Col>
                <Col>
                    <strong>{user?.username}</strong>
                </Col>
            </Row>
            <Divider />
            <Menu
                theme="dark"
                mode="inline"
                selectedKeys={[selectedMenu]}
                items={menuItems}
                onClick={closeDrawer}
            />
        </>
    );

    if (breakpoint.xs) {
        return (
            <>
                <div
                    className={s.mobileBar}
                    style={{
                        background: token.colorBgContainer,
                        borderRadius: token.borderRadiusLG,
                    }}
                >
                    <Row align={"middle"} gutter={8} wrap={false}>
                        <Col flex={"none"}>
                            <UserAvatar photo={user?.photo_url} size={36} />
                        </Col>
                        <Col flex={"auto"} style={{ minWidth: 0 }}>
                            <div className={s.mobileName}>
                                {user?.username ?? "Мой профиль"}
                            </div>
                            <div className={s.mobileHint}>
                                Панель управления
                            </div>
                        </Col>
                        <Col flex={"none"}>
                            <Button
                                icon={<MenuOutlined />}
                                onClick={() => setIsDrawerOpen(true)}
                            >
                                Меню
                            </Button>
                        </Col>
                    </Row>
                </div>
                <Drawer
                    placement="left"
                    width={280}
                    open={isDrawerOpen}
                    onClose={closeDrawer}
                    title="Меню"
                    rootClassName={s.drawerRoot}
                    styles={{ body: { padding: "8px 12px 16px" } }}
                >
                    {menuContent}
                    <div className={s.drawerFooter}>
                        <Button
                            block
                            className={s.logoutButton}
                            onClick={logout}
                        >
                            Выйти из аккаунта
                        </Button>
                    </div>
                </Drawer>
            </>
        );
    }

    return (
        <Layout.Sider collapsedWidth={0} width={220} className={s.sider}>
            <div
                style={{
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                }}
            >
                <div>
                    <div className="demo-logo-vertical" />
                    {menuContent}
                </div>
                <div style={{ padding: 12 }}>
                    <Button
                        block
                        className={s.logoutButton}
                        onClick={logout}
                    >
                        Выйти из аккаунта
                    </Button>
                </div>
            </div>
        </Layout.Sider>
    );
};

export default PanelMenu;
