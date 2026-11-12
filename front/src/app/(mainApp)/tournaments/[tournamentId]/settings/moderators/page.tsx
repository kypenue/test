"use client";

import {
    useGetAllUsersQuery,
    useGetCurrentUserQuery,
} from "@/services/User/user";
import { useDebounceValue } from "usehooks-ts";
import {
    App,
    Avatar,
    Divider,
    List,
    Segmented,
    Select,
    Space,
    Spin,
    Typography,
} from "antd";
import { useCallback, useMemo, useState } from "react";
import { userMock } from "@/shared/constants/userMock";
import { TournamentRoles } from "@/components/TournamentRoles";
import {
    useAssignTournamentRoleMutation,
    useGetTournamentRolesQuery,
    useSetTournamentCreatorMutation,
} from "@/services/Roles/roles";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import { ContentCard } from "@/components/ContentCard";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import { useTournamentRole } from "@/shared/hooks/useTournamentRole";
import {
    TOURNAMENT_ROLES,
    TOURNAMENT_ROLES_MAP,
} from "@/shared/types/models/Tournament";
import { TOURNAMENT_ROLES_VALUE } from "@/shared/constants/roles";
import Link from "next/link";
import s from "./style.module.scss";

interface ModeratorsPageProps {
    params: { tournamentId: string };
}

const ModeratorsPage = ({ params: { tournamentId } }: ModeratorsPageProps) => {
    const [debouncedUserSearch, setUserSearch] = useDebounceValue("", 500);
    const [roleType, setRoleType] =
        useState<TOURNAMENT_ROLES>(TOURNAMENT_ROLES_MAP.MODERATOR);
    const { modal, message } = App.useApp();

    const { currentData: currentUser } = useGetCurrentUserQuery();
    const { currentData: tournament } = useGetTournamentByIdQuery({
        id: tournamentId,
    });
    const { currentData: tournamentRoles } = useGetTournamentRolesQuery({
        tournamentId,
    });
    const { isSystemAdmin, isTournamentOrganizer } =
        useTournamentRole(tournamentId);

    const { currentData, isFetching } = useGetAllUsersQuery(
        { search: debouncedUserSearch || "" },
        {
            skip: !debouncedUserSearch || debouncedUserSearch?.length < 1,
            refetchOnMountOrArgChange: true,
        },
    );
    const handleUserSearch = useCallback((value: string) => {
        setUserSearch(value);
    }, []);
    const [assignRole] = useAssignTournamentRoleMutation();
    const [setCreator] = useSetTournamentCreatorMutation();

    // Себе роль назначить нельзя (в том числе «понизить» себя с организатора
    // до модератора), а тем, у кого эта роль уже есть, — тем более.
    const usersWithCurrentRole = useMemo(() => {
        return new Set(
            (tournamentRoles?.payload ?? [])
                .filter((role) => role.role_type === roleType)
                .map((role) => role.user.id),
        );
    }, [tournamentRoles?.payload, roleType]);

    const excludedRoleUserIds = useMemo(() => {
        const excluded = new Set(usersWithCurrentRole);
        if (currentUser?.id) {
            excluded.add(currentUser.id);
        }
        if (tournament?.creator?.id) {
            excluded.add(tournament.creator.id);
        }
        return excluded;
    }, [usersWithCurrentRole, currentUser?.id, tournament?.creator?.id]);

    const roleOptions = useMemo(
        () =>
            (currentData?.payload ?? [])
                .filter((option) => !excludedRoleUserIds.has(option.id))
                .map((option) => ({
                    value: option.id,
                    label: (
                        <List>
                            <List.Item>
                                <List.Item.Meta
                                    avatar={<Avatar src={userMock.avatar} />}
                                    title={option.username}
                                    description={option.email}
                                />
                            </List.Item>
                        </List>
                    ),
                })),
        [currentData?.payload, excludedRoleUserIds],
    );

    const creatorOptions = useMemo(
        () =>
            (currentData?.payload ?? [])
                .filter((option) => option.id !== tournament?.creator?.id)
                .map((option) => ({
                    value: option.id,
                    label: (
                        <List>
                            <List.Item>
                                <List.Item.Meta
                                    avatar={<Avatar src={userMock.avatar} />}
                                    title={option.username}
                                    description={option.email}
                                />
                            </List.Item>
                        </List>
                    ),
                })),
        [currentData?.payload, tournament?.creator?.id],
    );

    const canTransferCreator =
        isSystemAdmin || tournament?.creator?.id === currentUser?.id;

    const handleModeratorClick = (value: string) => {
        setUserSearch("");
        const roleLabel = TOURNAMENT_ROLES_VALUE[roleType].toLowerCase();
        modal.confirm({
            title: "Подтверждение",
            content: `Вы точно хотите назначить пользователя ${roleLabel}?`,
            onOk: () => handleRoleAssign(value, roleType),
            cancelText: "Отмена",
            closable: true,
        });
    };

    const handleRoleAssign = (userId: string, role: TOURNAMENT_ROLES) => {
        return assignRole({
            tournamentId,
            user_id: userId,
            role_type: role,
        }).then((res) => {
            if ("data" in res) {
                message.success(
                    `Пользователю выданы полномочия: ${TOURNAMENT_ROLES_VALUE[role].toLowerCase()}`,
                );
            }
            if ("error" in res && res.error) {
                getErrorMessage(res.error, message);
            }
        });
    };

    const handleCreatorChange = (value: number) => {
        if (!value || value === tournament?.creator?.id) {
            return;
        }
        setUserSearch("");
        const selected = currentData?.payload.find(
            (user) => user.id === value,
        );
        modal.confirm({
            title: "Сменить создателя турнира?",
            content: selected
                ? `Новым создателем станет ${selected.username}. Текущий создатель сохранит роль организатора.`
                : "Новым создателем станет выбранный пользователь. Текущий создатель сохранит роль организатора.",
            okText: "Сменить",
            cancelText: "Отмена",
            onOk: () =>
                setCreator({ tournamentId, user_id: value }).then((res) => {
                    if ("data" in res) {
                        message.success("Создатель турнира изменён");
                    }
                    if ("error" in res && res.error) {
                        getErrorMessage(res.error, message);
                    }
                }),
        });
    };

    return (
        <ContentCard>
            {canTransferCreator && (
                <>
                    <Typography.Title level={5}>
                        Создатель турнира
                    </Typography.Title>
                    {tournament?.creator?.id ? (
                        <Link
                            href={`/account/${tournament.creator.id}`}
                            className={s.creatorRow}
                        >
                            <Avatar size={40} src={userMock.avatar} />
                            <div className={s.creatorText}>
                                <span className={s.creatorName}>
                                    {tournament.creator.username ?? "—"}
                                </span>
                                <span className={s.creatorMeta}>
                                    Текущий создатель
                                </span>
                            </div>
                        </Link>
                    ) : (
                        <div className={s.creatorRow}>
                            <Avatar size={40} src={userMock.avatar} />
                            <div className={s.creatorText}>
                                <span className={s.creatorName}>—</span>
                                <span className={s.creatorMeta}>
                                    Текущий создатель
                                </span>
                            </div>
                        </div>
                    )}
                    <Select
                        value={null}
                        onChange={handleCreatorChange}
                        placeholder="Сменить создателя"
                        onSearch={handleUserSearch}
                        showSearch={true}
                        style={{ width: "100%", marginTop: 12 }}
                        options={creatorOptions}
                        filterOption={() => true}
                        notFoundContent={
                            isFetching ? <Spin size="small" /> : null
                        }
                    />
                    <Divider />
                </>
            )}

            <Typography.Title level={5}>Назначить роль</Typography.Title>
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                <Segmented
                    block={true}
                    value={roleType}
                    onChange={(value) =>
                        setRoleType(value as TOURNAMENT_ROLES)
                    }
                    options={[
                        {
                            label: TOURNAMENT_ROLES_VALUE.MODERATOR,
                            value: TOURNAMENT_ROLES_MAP.MODERATOR,
                        },
                        {
                            label: TOURNAMENT_ROLES_VALUE.ORGANIZER,
                            value: TOURNAMENT_ROLES_MAP.ORGANIZER,
                        },
                    ]}
                />
                <Select
                    value={null}
                    onChange={handleModeratorClick}
                    placeholder="Найти пользователя"
                    onSearch={handleUserSearch}
                    showSearch={true}
                    style={{ width: "100%" }}
                    options={roleOptions}
                    filterOption={() => true}
                    notFoundContent={
                        isFetching ? <Spin size="small" /> : null
                    }
                />
            </Space>
            <Divider />
            <Typography.Title level={5}>Роли турнира</Typography.Title>
            <TournamentRoles
                tournamentId={tournamentId}
                canManage={isTournamentOrganizer}
            />
        </ContentCard>
    );
};

export default ModeratorsPage;
