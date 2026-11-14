import { useEffect } from "react";

/**
 * Закрывает выпадающее меню при прокрутке страницы или её внутреннего
 * контейнера. Иначе popup Ant Design остаётся на месте и при прокрутке
 * настроек «залезает» на фиксированную шапку сайта.
 *
 * Прокрутка внутри самого popup (список пользователей, команд и т.п.)
 * не должна закрывать меню — иначе «скролбар пропадает» после первого
 * движения колесом.
 *
 * capture: true нужен, чтобы ловить scroll не только у window, но и у
 * внутренних скролл-контейнеров (например, .content в настройках).
 */
const POPUP_SELECTOR =
    ".ant-select-dropdown, .ant-dropdown, .ant-picker-dropdown, .ant-popover, .ant-tooltip";

export const useCloseOnScroll = (isOpen: boolean, close: () => void) => {
    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleScroll = (event: Event) => {
            const target = event.target as HTMLElement | null;
            if (target?.closest?.(POPUP_SELECTOR)) {
                return;
            }
            close();
        };

        window.addEventListener("scroll", handleScroll, true);
        return () =>
            window.removeEventListener("scroll", handleScroll, true);
    }, [isOpen, close]);
};
