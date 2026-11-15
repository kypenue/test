"use client";

import { Button, Layout, Result, Spin } from "antd";
import React, { useEffect, useState } from "react";
import { ContentCard } from "@/components/ContentCard";
import { STORAGE } from "@/services/Storage";

const AUTH_HREF = "/auth?next=%2Ftournaments%2Fcreate";
const AUTH_CHANGED_EVENT = "cuply-auth-changed";

type AuthStatus = "checking" | "authorized" | "anonymous";

/**
 * Создание турнира доступно только авторизованным.
 *
 * Прямой заход без сессии уводит на форму входа. Если же пользователь
 * вышел, уже находясь на этой странице, показываем понятное предложение
 * войти вместо 404.
 */
const TournamentCreationLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => {
    const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");

    useEffect(() => {
        if (STORAGE.getToken()) {
            setAuthStatus("authorized");
        } else {
            // Прямой заход без входа: как и раньше, отправляем на /auth.
            window.location.replace(AUTH_HREF);
        }

        const handleAuthChanged = () => {
            setAuthStatus(STORAGE.getToken() ? "authorized" : "anonymous");
        };

        window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
        window.addEventListener("storage", handleAuthChanged);
        return () => {
            window.removeEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
            window.removeEventListener("storage", handleAuthChanged);
        };
    }, []);

    return (
        <Layout>
            <ContentCard
                // Заголовок относится к форме создания, а не к экрану
                // «нужно войти»: на нём заголовка быть не должно.
                title={
                    authStatus === "authorized"
                        ? "Создание турнира"
                        : undefined
                }
                titleFontSize={21}
                // Страница создания занимает весь экран, поэтому футер
                // остаётся ниже области просмотра.
                style={{
                    minHeight: "calc(100vh - var(--cuply-header-height))",
                }}
            >
                {authStatus === "authorized" && children}
                {authStatus === "anonymous" && (
                    <Result
                        status="info"
                        title="Нужно войти в аккаунт"
                        subTitle="Для просмотра этой страницы нужно войти в аккаунт."
                        extra={
                            <Button type="primary" href={AUTH_HREF}>
                                Войти
                            </Button>
                        }
                    />
                )}
                {authStatus === "checking" && (
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "center",
                            padding: "48px 0",
                        }}
                    >
                        <Spin />
                    </div>
                )}
            </ContentCard>
        </Layout>
    );
};

export default TournamentCreationLayout;
