"use client";

import { Button, Flex, Layout, Result, Spin } from "antd";
import React, { useEffect, useState } from "react";
import { ContentCard } from "@/components/ContentCard";
import { STORAGE } from "@/services/Storage";
import { useGetCurrentUserQuery } from "@/services/User/user";

const AUTH_HREF = "/auth?next=%2Ftournaments%2Fcreate";
const VERIFY_EMAIL_HREF = "/auth/verify";
const AUTH_CHANGED_EVENT = "cuply-auth-changed";

type AuthStatus = "checking" | "authorized" | "anonymous";

/**
 * Создание турнира доступно только авторизованным с подтверждённым email.
 *
 * Прямой заход без сессии уводит на форму входа. Если же пользователь
 * вышел, уже находясь на этой странице, показываем понятное предложение
 * войти вместо 404. При неподтверждённом email показываем предупреждение
 * с переходом на подтверждение почты.
 */
const TournamentCreationLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => {
    const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");
    const { currentData: currentUser, isFetching: isUserFetching } =
        useGetCurrentUserQuery();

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

    const isAuthorized = authStatus === "authorized";
    const isCheckingUser = isAuthorized && isUserFetching;
    const canCreateTournament =
        isAuthorized && !isUserFetching && !!currentUser?.is_verified;
    const isEmailNotVerified =
        isAuthorized && !isUserFetching && !currentUser?.is_verified;
    const showSpinner = authStatus === "checking" || isCheckingUser;

    return (
        <Layout>
            <ContentCard
                // Заголовок относится к форме создания, а не к экрану
                // «нужно войти»/«подтвердите email»: на них заголовка быть
                // не должно.
                title={
                    canCreateTournament ? "Создание турнира" : undefined
                }
                titleFontSize={21}
                // Страница создания занимает весь экран, поэтому футер
                // остаётся ниже области просмотра.
                style={{
                    minHeight: "calc(100vh - var(--cuply-header-height))",
                }}
            >
                {canCreateTournament && children}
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
                {isEmailNotVerified && (
                    <Result
                        status="warning"
                        title="Подтвердите email"
                        subTitle="Чтобы создать турнир, сначала подтвердите адрес электронной почты."
                        extra={
                            <Flex gap={12} justify="center" wrap>
                                <Button
                                    type="primary"
                                    href={VERIFY_EMAIL_HREF}
                                >
                                    Подтвердить email
                                </Button>
                                <Button href="/tournaments">
                                    К турнирам
                                </Button>
                            </Flex>
                        }
                    />
                )}
                {showSpinner && (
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
