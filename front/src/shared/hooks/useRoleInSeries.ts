import { useGetCurrentUserQuery } from "@/services/User/user";
import { useIsAdmin } from "@/shared/hooks/useIsAdmin";
import { useParams } from "next/navigation";
import { useTournamentRole } from "@/shared/hooks/useTournamentRole";

interface useRoleInMatchProps {
    homePlayerId?: number;
    guestPlayerId?: number;
}

export const useRoleInMatch = ({
    homePlayerId,
    guestPlayerId,
}: useRoleInMatchProps) => {
    const params = useParams<{ tournamentId: string }>();
    const { currentData: user } = useGetCurrentUserQuery();
    const { isAdmin } = useIsAdmin();
    const { isSystemAdmin, isTournamentOrganizer, isTournamentModerator } =
        useTournamentRole(params?.tournamentId ?? "");

    // Сравнивать id можно только когда известен и пользователь, и игрок.
    // Иначе у неавторизованного пользователя оба id — undefined, и он
    // ошибочно считается и хозяином, и гостем матча.
    const userId = user?.id;
    const isGuestPlayer =
        !!userId && !!guestPlayerId && userId === guestPlayerId;
    const isHomePlayer = !!userId && !!homePlayerId && userId === homePlayerId;

    return {
        isTournamentManagementAvailable:
            !!isSystemAdmin ||
            !!isTournamentOrganizer ||
            !!isTournamentModerator,
        isAdmin: !!isSystemAdmin,
        isTournamentOrganizer,
        isTournamentModerator,
        isGuestPlayer,
        isHomePlayer,
        isViewer: !isAdmin && !isGuestPlayer && !isHomePlayer,
    };
};
