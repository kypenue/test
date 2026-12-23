const PENDING_TAB_STORAGE_KEY = "tournament_requested_tab";

/**
 * Запоминает вкладку турнира, которую пользователь хотел открыть до входа.
 * После авторизации (возврат со страницы /auth) `restorePendingTab` вернёт
 * его на эту вкладку.
 */
export const rememberRequestedTab = (tab: string): void => {
    window.localStorage.setItem(
        PENDING_TAB_STORAGE_KEY,
        `${window.location.pathname}#${tab}`,
    );
};

/** Открывает ранее запрошенную вкладку, если мы вернулись с той же страницы. */
export const restorePendingTab = (): void => {
    const pending = window.localStorage.getItem(PENDING_TAB_STORAGE_KEY);
    if (pending === null) {
        return;
    }
    window.localStorage.removeItem(PENDING_TAB_STORAGE_KEY);

    const separator = pending.lastIndexOf("#");
    const pathname = pending.slice(0, separator);
    const tab = pending.slice(separator + 1);
    if (pathname !== window.location.pathname) {
        return;
    }
    window.history.replaceState(
        null,
        "",
        `${pathname}?${new URLSearchParams({ tab })}`,
    );
};
