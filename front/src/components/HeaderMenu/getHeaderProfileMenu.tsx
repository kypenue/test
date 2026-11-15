import { MenuProps } from "antd";
import Link from "next/link";

export const getHeaderProfileMenu = (
    // Выход без ухода со страницы: чистит токен, кэш и обновляет страницу.
    logout: () => void,
    userRole: number,
    username?: string,
): MenuProps["items"] => {
    return [
        {
            key: "/account",
            label: (
                <Link href={username ? `/${username}` : "/account/current"}>
                    Аккаунт
                </Link>
            ),
        },
        {
            key: "/panel",
            label: <Link href="/panel">Панель управления</Link>,
        },
        { type: "divider" },
        {
            key: "/logout",
            onClick: logout,
            label: "Выход",
        },
    ];
};
