"use client";

import { Spin } from "antd";
import { useEffect } from "react";
import { STORAGE } from "@/services/Storage";
import { syncAuthCookie } from "@/shared/lib/authCookie";

/**
 * Промежуточная страница для сессий, начатых до релиза cookie-сессий
 * (и для прямых заходов в настройки без cookie).
 *
 * Токен из localStorage переносим в httpOnly-cookie и возвращаемся на
 * исходный адрес. Если токена нет:
 *  - для страниц с обязательной авторизацией (unauth=auth) — на форму входа
 *    с возвратом на исходную страницу;
 *  - для служебных разделов — на настоящий 404.
 */
const SessionCheckPage = () => {
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const next = params.get("next");
        const target =
            next && next.startsWith("/") && !next.startsWith("//")
                ? next
                : "/";
        const requireAuth = params.get("unauth") === "auth";

        const fallback = requireAuth
            ? `/auth?next=${encodeURIComponent(target)}`
            : "/missing";

        const token = STORAGE.getToken();

        if (!token) {
            window.location.replace(fallback);
            return;
        }

        void syncAuthCookie(token).then((response) => {
            window.location.replace(response?.ok ? target : fallback);
        });
    }, []);

    return (
        <div
            style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "40vh",
            }}
        >
            <Spin />
        </div>
    );
};

export default SessionCheckPage;
