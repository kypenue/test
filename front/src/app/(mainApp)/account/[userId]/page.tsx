"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "antd";
import { NotFoundView } from "@/components/NotFoundView";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useToken } from "@/shared/hooks/useToken";

/**
 * Старые адреса профиля.
 *
 * /account/current → /{никнейм} (канонический адрес своего профиля),
 * /account/{id} → /user/{id} (профиль по статическому id).
 * Сами маршруты оставлены, чтобы ранее скопированные ссылки не ломались.
 */
const AccountRedirectPage = ({ params }: { params: { userId: string } }) => {
    const router = useRouter();
    const isCurrent = ["current", "me"].includes(params.userId);
    const { isInitialized, isTokenAvailable } = useToken();

    const { currentData: currentUser } =
        useGetCurrentUserQuery(undefined, { skip: !isCurrent });

    useEffect(() => {
        if (isCurrent) {
            if (currentUser?.username) {
                router.replace(`/${currentUser.username}`);
            }
            return;
        }
        router.replace(`/user/${params.userId}`);
    }, [isCurrent, currentUser?.username, params.userId, router]);

    if (!isCurrent) {
        return <Skeleton active paragraph={{ rows: 6 }} />;
    }

    if (!isInitialized) {
        return <Skeleton active paragraph={{ rows: 6 }} />;
    }

    if (!isTokenAvailable) {
        return <NotFoundView />;
    }

    return <Skeleton active paragraph={{ rows: 6 }} />;
};

export default AccountRedirectPage;
