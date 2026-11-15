"use client";

import { createContext, useContext } from "react";
import { useParams } from "next/navigation";

/**
 * Данные профиля, общие для всех вкладок.
 *
 * Адрес профиля теперь /{никнейм} (а старый числовой — /user/{id}),
 * поэтому вкладкам нельзя полагаться на имя параметра userId: у разных
 * маршрутов оно разное. Провайдер один раз резолвит никнейм в числовой
 * id, а компоненты читают готовые значения отсюда.
 */
export interface ProfileContextValue {
    /** Числовой id пользователя: по нему работают все API-фильтры. */
    userId: string;
    username: string;
    /** Каноническая ссылка на профиль: /{никнейм}. */
    profileHref: string;
    isCurrentUser: boolean;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export const ProfileProvider = ProfileContext.Provider;

/**
 * Параметры профиля текущей страницы.
 *
 * Если провайдера нет (например, компонент переиспользован вне профиля),
 * откатываемся к параметрам маршрута — так старые страницы продолжают
 * работать без изменений.
 */
export const useProfileParams = (): Pick<
    ProfileContextValue,
    "userId" | "profileHref"
> => {
    const context = useContext(ProfileContext);
    const params = useParams<{
        userId?: string;
        id?: string;
        username?: string;
    }>();

    if (context) {
        return {
            userId: context.userId,
            profileHref: context.profileHref,
        };
    }

    const userId = params?.userId ?? params?.id ?? params?.username ?? "";

    return {
        userId,
        profileHref: `/user/${userId}`,
    };
};

export const useProfileContext = () => useContext(ProfileContext);
