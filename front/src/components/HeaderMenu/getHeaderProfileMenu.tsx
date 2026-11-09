import { MenuProps } from "antd";
import Link from "next/link";
import { profileMenuItemsUtil } from "@/components/HeaderMenu/index";
import { ApartmentOutlined } from "@ant-design/icons";
import React from "react";

export const getHeaderProfileMenu = (
    // Выход без ухода со страницы: чистит токен, кэш и обновляет страницу.
    logout: () => void,
    userRole: number,
): MenuProps["items"] => {

    return [
        {
            key: "/account",
            label: <Link href="/account/current">Аккаунт</Link>,
        },
        {
            key: "/panel",
            label: "Панель управления",
            children: profileMenuItemsUtil!,
        },
        { type: "divider" },
        {
            key: "/logout",
            onClick: logout,
            label: "Выход",
        },
    ];
};
