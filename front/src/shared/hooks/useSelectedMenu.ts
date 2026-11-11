import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { MenuProps } from "antd";

/**
 * Возвращает key пункта меню, который соответствует текущему URL.
 *
 * Раньше использовался `pathname.includes(key)`, из-за чего ключ `/panel`
 * совпадал с любым адресом `/panel/...` и подсвечивался «Мой профиль».
 * Теперь сравниваем путь целиком либо как префикс с границей сегмента.
 */
export const useSelectedMenu = (menuItems: MenuProps["items"]) => {
    const pathname = usePathname();

    return useMemo(() => {
        const currentPath = (pathname || "/").replace(/\/+$/, "") || "/";

        const keys = (menuItems ?? []).flatMap((item) =>
            item &&
            "key" in item &&
            typeof item["key"] === "string" &&
            item["key"]
                ? [item["key"]]
                : [],
        );

        const exactMatch = keys.find((key) => key === currentPath);
        if (exactMatch) {
            return exactMatch;
        }

        const nestedMatch = keys
            .filter((key) => currentPath.startsWith(`${key}/`))
            .sort((a, b) => b.length - a.length)[0];

        return nestedMatch ?? "";
    }, [pathname, menuItems]);
};
