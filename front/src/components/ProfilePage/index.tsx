"use client";

import { Col, Row, Skeleton } from "antd";
import { ProfileUserTop } from "@/components/ProfileUserTop";
import { ProfileTabs } from "@/components/ProfileTabs";
import { ProfileUnverifiedEmailAlert } from "@/components/ProfileUnverifiedEmailAlert";
import { NotFoundView } from "@/components/NotFoundView";
import {
    useGetCurrentUserQuery,
    useGetUserByIdQuery,
} from "@/services/User/user";
import { ProfileProvider } from "@/components/ProfilePage/ProfileContext";

interface ProfilePageProps {
    /** Никнейм из адреса /{nickname} либо id из /user/{id}. */
    identifier: string;
}

/**
 * Профиль пользователя.
 *
 * Бэкенд GET /users/{identifier} принимает и числовой id, и никнейм,
 * поэтому одним компонентом обслуживаются оба публичных адреса:
 * /{nickname} и /user/{id}. Вкладкам передаётся уже числовой id.
 */
export const ProfilePage = ({ identifier }: ProfilePageProps) => {
    const isCurrentAlias = ["current", "me"].includes(identifier);

    const byIdentifier = useGetUserByIdQuery(identifier, {
        skip: isCurrentAlias,
    });
    const currentAlias = useGetCurrentUserQuery(undefined, {
        skip: !isCurrentAlias,
    });
    const { currentData: currentUser } = useGetCurrentUserQuery();

    const user = isCurrentAlias
        ? currentAlias.currentData
        : byIdentifier.currentData;
    const isLoading = isCurrentAlias
        ? currentAlias.isLoading
        : byIdentifier.isLoading;

    if (!user && isLoading) {
        return <Skeleton active paragraph={{ rows: 6 }} />;
    }

    if (!user) {
        return <NotFoundView />;
    }

    const isCurrentUser = currentUser?.id === user.id;

    return (
        <ProfileProvider
            value={{
                userId: String(user.id),
                username: user.username,
                profileHref: `/${user.username}`,
                isCurrentUser,
            }}
        >
            <Row gutter={[24, 24]}>
                <Col span={24}>
                    <ProfileUserTop />
                </Col>
                {isCurrentUser && <ProfileUnverifiedEmailAlert />}
                <Col span={24}>
                    <ProfileTabs />
                </Col>
            </Row>
        </ProfileProvider>
    );
};
