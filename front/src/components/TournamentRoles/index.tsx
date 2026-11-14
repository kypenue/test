import {
    useGetTournamentRolesQuery,
    useRemoveTournamentRoleMutation,
} from "@/services/Roles/roles";
import { App, Button, Empty, List, Popconfirm, Typography } from "antd";
import { UserAvatar } from "@/components/UserAvatar";
import { useTournamentRole } from "@/shared/hooks/useTournamentRole";
import { TOURNAMENT_ROLES_VALUE } from "@/shared/constants/roles";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import { useGetCurrentUserQuery } from "@/services/User/user";
import Link from "next/link";

interface TournamentRolesProps {
    tournamentId: string;
    canManage?: boolean;
}

export const TournamentRoles = ({
    tournamentId,
    canManage,
}: TournamentRolesProps) => {
    const { message } = App.useApp();

    const { currentData } = useGetTournamentRolesQuery({ tournamentId });
    const { currentData: currentUser } = useGetCurrentUserQuery();
    const { isTournamentOrganizer } = useTournamentRole(tournamentId);
    const canRemoveRoles = canManage ?? isTournamentOrganizer;
    const [removeRole] = useRemoveTournamentRoleMutation();

    const handleRoleRemoval = (roleId: string) => {
        removeRole({ tournamentId, roleId }).then((res) => {
            if ("data" in res) {
                message.success("Полномочия модератора удалены");
            }
            if ("error" in res && res.error) {
                getErrorMessage(res.error, message);
            }
        });
    };
    return (
        <List>
            {currentData?.payload?.length === 0 && (
                <Empty
                    imageStyle={{ height: "fit-content" }}
                    image={<Typography.Title>🍃</Typography.Title>}
                    description={"Роли не назначены"}
                ></Empty>
            )}
            {currentData?.payload.map((role) => (
                <List.Item
                    key={role.id}
                    actions={
                        canRemoveRoles && role.user.id !== currentUser?.id
                            ? [
                                  <Popconfirm
                                      title="Подтвердите удаление"
                                      description={`У пользователя будут отобраны полномочия «${TOURNAMENT_ROLES_VALUE[role.role_type]}»`}
                                      okText="Удалить"
                                      cancelText="Отмена"
                                      onConfirm={() =>
                                          handleRoleRemoval(role.id)
                                      }
                                  >
                                      <Button danger>Удалить</Button>
                                  </Popconfirm>,
                              ]
                            : []
                    }
                >
                    <List.Item.Meta
                        avatar={
                            <Link href={`/account/${role.user.id}`}>
                                <UserAvatar photo={role.user.photo_url} />
                            </Link>
                        }
                        title={
                            <Link href={`/account/${role.user.id}`}>
                                {role.user.username}
                            </Link>
                        }
                        description={TOURNAMENT_ROLES_VALUE[role.role_type]}
                    />
                </List.Item>
            ))}
        </List>
    );
};
