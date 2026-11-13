import { useEffect } from "react";

/**
 * Закрывает выпадающее меню при прокрутке страницы или её внутреннего
 * контейнера. Иначе popup Ant Design остаётся на месте и при прокрутке
 * настроек «залезает» на фиксированную шапку сайта.
 *
 * capture: true нужен, чтобы ловить scroll не только у window, но и у
 * внутренних скролл-контейнеров (например, .content в настройках).
 */
export const useCloseOnScroll = (isOpen: boolean, close: () => void) => {
    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleScroll = () => close();
        window.addEventListener("scroll", handleScroll, true);
        return () =>
            window.removeEventListener("scroll", handleScroll, true);
    }, [isOpen, close]);
};
