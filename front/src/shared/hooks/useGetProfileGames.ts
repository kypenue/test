import { useIsCurrentUser } from "@/shared/hooks/useIsCurrentUser";
import {
    useGetCurrentUserGamerAccountsQuery,
    useGetGamerAccountsQuery,
} from "@/services/Games/games";
import { GamerModel } from "@/shared/types/models/Games";
import { useProfileParams } from "@/components/ProfilePage/ProfileContext";

interface ReturnProps {
    gamesData: Array<GamerModel> | undefined;
    isLoading: boolean;
}
export const useGetProfileGames = (): ReturnProps => {
    const { userId } = useProfileParams();
    const isCurrentUser = useIsCurrentUser(userId);
    const {
        currentData: currentUserAccounts,
        isLoading: isCurrentUserAccountsLoading,
    } = useGetCurrentUserGamerAccountsQuery({}, { skip: !isCurrentUser });
    const { currentData: userAccounts, isLoading: isUserAccountsLoading } =
        useGetGamerAccountsQuery(
            {
                user_id: userId,
            },
            { skip: isCurrentUser },
        );

    const isLoading = isCurrentUserAccountsLoading || isUserAccountsLoading;

    const gamesData = (currentUserAccounts || userAccounts)?.payload;

    return { gamesData, isLoading };
};
