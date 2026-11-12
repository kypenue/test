/**
 * Куда вернуть пользователя после входа в аккаунт.
 *
 * Ссылки на форму входа несут текущий адрес в параметре ?next=: после
 * успешной авторизации LoginForm уводит туда же, где пользователь нажал
 * «Войти». Значение проверяется, чтобы нельзя было увести на чужой сайт.
 */

/** Адрес, куда ведём, если возврат не задан или небезопасен. */
export const DEFAULT_AFTER_LOGIN = "/account/current";

/**
 * Адрес возврата после входа, сохранённый в sessionStorage.
 *
 * Так ссылка на форму входа может быть просто «/auth», без ?next= в адресной
 * строке: страница авторизации запоминает возврат и очищает URL.
 */
const AUTH_RETURN_STORAGE_KEY = "cuply_auth_return";

/**
 * Проверяет, что адрес — внутренний путь: начинается с одного «/»,
 * не с «//» и не ведёт вперёд на страницы авторизации и ошибок.
 */
export const isSafeNextPath = (path: string | null | undefined) => {
    if (!path || !path.startsWith("/") || path.startsWith("//")) {
        return false;
    }
    if (path.includes("\\")) {
        return false;
    }
    const pathname = path.split(/[?#]/)[0];
    return !(
        pathname === "/auth" ||
        pathname.startsWith("/auth/") ||
        pathname.startsWith("/error")
    );
};

/** Текущий адрес страницы вместе с query и hash. */
const currentLocationPath = () => {
    const { pathname, search, hash } = window.location;
    return `${pathname}${search}${hash}`;
};

/**
 * Собирает адрес формы входа с возвратом на текущую страницу.
 * `home` — лендинг организаторов: после входа сразу ведём в кабинет.
 */
export const buildAuthHref = (home = false): string => {
    if (typeof window === "undefined" || home) {
        return "/auth";
    }
    const path = currentLocationPath();
    return isSafeNextPath(path) && !path.startsWith("/auth")
        ? `/auth?next=${encodeURIComponent(path)}`
        : "/auth";
};

/**
 * Читает ?next= из текущего адреса. Берём window.location, а не
 * useSearchParams, чтобы форме входа не требовался <Suspense>.
 */
export const getNextFromLocation = (): string | null => {
    if (typeof window === "undefined") {
        return null;
    }
    const next = new URLSearchParams(window.location.search).get("next");
    return isSafeNextPath(next) ? next : null;
};

/** Запомнить адрес возврата в текущей вкладке. */
export const rememberReturnPath = (path: string | null | undefined) => {
    if (typeof window === "undefined" || !path || !isSafeNextPath(path)) {
        return;
    }
    window.sessionStorage.setItem(AUTH_RETURN_STORAGE_KEY, path);
};

/** Забрать и удалить сохранённый адрес возврата. */
export const consumeReturnPath = (): string | null => {
    if (typeof window === "undefined") {
        return null;
    }
    const path = window.sessionStorage.getItem(AUTH_RETURN_STORAGE_KEY);
    window.sessionStorage.removeItem(AUTH_RETURN_STORAGE_KEY);
    return isSafeNextPath(path) ? path : null;
};

/** Адрес возврата после входа или аккаунт пользователя по умолчанию. */
export const resolveNextPath = (): string => {
    if (typeof window === "undefined") {
        return DEFAULT_AFTER_LOGIN;
    }
    return getNextFromLocation() ?? consumeReturnPath() ?? DEFAULT_AFTER_LOGIN;
};
