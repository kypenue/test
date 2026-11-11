"use client";

import { useEffect } from "react";
import { syncAuthCookie } from "@/shared/lib/authCookie";

/**
 * Поддерживает httpOnly-cookie сессии в актуальном состоянии.
 *
 * Токен хранится в localStorage, поэтому сервер о нём не знает. При загрузке
 * приложения переносим токен в cookie (или убираем протухшую cookie), чтобы
 * серверные проверки прав могли отдавать настоящий HTTP 404.
 */
export const AuthCookieSync = () => {
    useEffect(() => {
        void syncAuthCookie();
    }, []);

    return null;
};
