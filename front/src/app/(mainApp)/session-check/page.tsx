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
 * исходный адрес. Если токена нет — отправляем на настоящий 404.
 */
const SessionCheckPage = () => {
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const next = params.get("next");
        const target = next && next.startsWith("/") && !next.startsWith("//")
            ? next
            : "/";

        const token = STORAGE.getToken();

        if (!token) {
            window.location.replace("/missing");
            return;
        }

        void syncAuthCookie(token).then((response) => {
            window.location.replace(response?.ok ? target : "/missing");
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
