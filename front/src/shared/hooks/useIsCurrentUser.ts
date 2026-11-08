import { useGetCurrentUserQuery } from "@/services/User/user";

export const useIsCurrentUser = (id: number | string) => {
    const { currentData } = useGetCurrentUserQuery();
    return (
        +id === currentData?.id || ["current", "me"].includes(id?.toString())
    );
};

/**
 * Как useIsCurrentUser, но отдельно сообщает, что данные ещё грузятся.
 *
 * До загрузки /users/current нельзя сделать вывод «это не я»: без флага
 * профиль своего аккаунта на мгновение показывал чужую заглушку.
 */
export const useIsCurrentUserState = (id: number | string) => {
    const { currentData, isLoading, isUninitialized } = useGetCurrentUserQuery();
    return {
        isCurrentUser:
            +id === currentData?.id || ["current", "me"].includes(id?.toString()),
        isResolved: !isLoading && !isUninitialized,
    };
};