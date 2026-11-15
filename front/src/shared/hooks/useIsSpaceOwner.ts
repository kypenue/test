import { useGetCommunityByIdQuery } from "@/services/Communities/community";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useToken } from "@/shared/hooks/useToken";

export const useIsSpaceOwner = (spaceId: string) => {
    const { isTokenAvailable, isInitialized: isTokenInitialized } =
        useToken();
    const { currentData: community, isLoading: isCommunityLoading } =
        useGetCommunityByIdQuery({
            communityId: spaceId,
        });
    const {
        currentData: user,
        isLoading: isUserLoading,
        isError: isUserError,
    } = useGetCurrentUserQuery();

    const isOwner = community?.creator.id === user?.id || false;

    /*
     * Права известны только после того, как прочитан токен и, если он есть,
     * загрузился пользователь. Иначе при переходе из карточки пространства
     * (кэш сообщества уже есть, а пользователь ещё нет) проверка успевала
     * решить, что владелец — не владелец, и уводила из настроек на /s.
     */
    const isAuthResolved =
        isTokenInitialized &&
        (!isTokenAvailable || !!user || isUserError);
    const isLoading =
        isCommunityLoading ||
        !isAuthResolved ||
        (isTokenAvailable && isUserLoading);

    return { isOwner, isLoading };
};
