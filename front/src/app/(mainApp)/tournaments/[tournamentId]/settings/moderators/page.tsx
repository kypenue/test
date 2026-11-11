"use client";

import { useGetAllUsersQuery, useGetCurrentUserQuery } from "@/services/User/user";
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

    const options = useMemo(() => {
        return currentData?.payload.map((option) => ({
            value: option.id,
            label: (
                <List>
                    <List.Item>
                        <List.Item.Meta
                            avatar={<Avatar src={userMock.avatar} />}
                            title={`@${option.username}`}
                            description={option.email}
                        />
                    </List.Item>
                </List>
            ),
        }));
    }, [currentData?.payload]);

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
                ? `Новым создателем станет @${selected.username}. Текущий создатель сохранит роль организатора.`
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
                    <List.Item>
                        <List.Item.Meta
                            avatar={<Avatar src={userMock.avatar} />}
                            title={
                                tournament?.creator?.username
                                    ? `@${tournament.creator.username}`
                                    : "—"
                            }
                            description="Текущий создатель"
                        />
                    </List.Item>
                    <Select
                        value={null}
                        onChange={handleCreatorChange}
                        placeholder="Сменить создателя"
                        onSearch={handleUserSearch}
                        showSearch={true}
                        style={{ width: "100%", marginTop: 12 }}
                        options={options}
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
                    placeholder={`Найти пользователя и назначить ${TOURNAMENT_ROLES_VALUE[roleType].toLowerCase()}`}
                    onSearch={handleUserSearch}
                    showSearch={true}
                    style={{ width: "100%" }}
                    options={options}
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
