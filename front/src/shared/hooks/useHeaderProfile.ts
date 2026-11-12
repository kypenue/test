import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import { useLocalStorage } from "usehooks-ts";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { Api } from "@/services/api";
import { clearAuthCookie } from "@/shared/lib/authCookie";

/** Разделы, которые без входа не имеют смысла: после выхода уводим с них. */
const PROTECTED_PREFIXES = ["/account", "/panel"];

const isProtectedPath = (pathname: string) =>
    PROTECTED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );

/** Если профиль так и не пришёл — не держим шапку пустой. */
const PROFILE_WAIT_MS = 3000;

/**
 * Пользователь и выход из аккаунта для шапки.
 *
 * Профиль запрашиваем только при наличии токена: анонимно шапке нечего
 * ждать /users/current. Пока профиль грузится, считаем его существующим,
 * чтобы «Войти» не мигала у авторизованного пользователя.
 *
 * Выход не покидает страницу: чистим токен и кэш RTK Query (иначе на
 * странице остались бы данные прошлого пользователя), затем перерисовываем
 * текущую страницу уже анонимно. Со страниц личного кабинета уводим на
 * главную, остальное просто остаётся на месте.
 */
export const useHeaderProfile = () => {
    const dispatch = useDispatch();
    const router = useRouter();
    const [token, _setToken, removeToken] = useLocalStorage("token", "", {
        deserializer: (v) => v,
        // Причина ошибок гидратации #418/#423: по умолчанию токен читался из
        // localStorage уже в первом клиентском рендере, а сервер его не видит.
        // Шапка рисовалась по-разному на сервере и в браузере. Теперь первый
        // рендер одинаков, токен подхватывается после монтирования.
        initializeWithValue: false,
    });
    const hasToken = !!token;

    // До монтирования токен ещё не прочитан: показываем нейтральное состояние
    // (как «профиль грузится»), чтобы «Войти» не мигала у авторизованного.
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    const { currentData: user, isLoading, isError, isUninitialized } =
        useGetCurrentUserQuery(undefined, { skip: !hasToken });

    // После сброса кэша запрос запускается заново в том же рендере, поэтому
    // «не инициализирован» здесь означает «скоро загрузится», а не «токена нет».
    const [waitedTooLong, setWaitedTooLong] = useState(false);
    useEffect(() => {
        if (!isUninitialized) {
            return;
        }
        const timer = window.setTimeout(
            () => setWaitedTooLong(true),
            PROFILE_WAIT_MS,
        );
        return () => window.clearTimeout(timer);
    }, [isUninitialized]);

    const profileFailed = isError || (isUninitialized && waitedTooLong);
    const hasProfile = hasToken && !profileFailed;
    const isLoaded = !!user;

    const logout = async () => {
        removeToken();
        // Cookie убираем до обновления страницы, иначе сервер ещё будет
        // считать пользователя авторизованным.
        await clearAuthCookie();
        // Страницы с обязательным входом (например, создание турнира)
        // слушают это событие и показывают предложение войти вместо 404.
        window.dispatchEvent(new Event("cuply-auth-changed"));
        dispatch(Api.util.resetApiState());
        if (isProtectedPath(window.location.pathname)) {
            router.replace("/");
        } else {
            router.refresh();
        }
    };

    return {
        user,
        /** Ждём профиль: шапку показываем, но без «Войти»/профиля. */
        isProfileLoading: !mounted || (hasToken && !isLoaded && !profileFailed),
        /** Показывать ли профиль пользователя и «Выйти». */
        hasProfile,
        logout,
    };
};
