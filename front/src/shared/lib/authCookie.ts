import { AUTH_SESSION_PATH } from "@/shared/constants/auth";
import { STORAGE } from "@/services/Storage";

/**
 * Держит httpOnly-cookie сессии в соответствии с токеном из localStorage.
 * Без аргумента берёт токен из хранилища.
 */
export const syncAuthCookie = (token?: string | null) => {
    const value = token ?? STORAGE.getToken();

    if (!value) {
        return clearAuthCookie();
    }

    return fetch(AUTH_SESSION_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ token: value }),
    }).catch(() => undefined);
};

/** Убирает серверную cookie-сессию (выход, 401). */
export const clearAuthCookie = () =>
    fetch(AUTH_SESSION_PATH, {
        method: "DELETE",
        credentials: "same-origin",
    }).catch(() => undefined);
