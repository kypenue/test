"use client";

import {
    useGetAllUsersQuery,
    useGetCurrentUserQuery,
} from "@/services/User/user";
import { useDebounceValue } from "usehooks-ts";
import {
    App,
    Avatar,
    Button,
    Divider,
    Dropdown,
    Empty,
    Input,
    List,
    Select,
    Spin,
    Typography,
} from "antd";
import { CloseOutlined, SearchOutlined } from "@ant-design/icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useCloseOnScroll } from "@/shared/hooks/useCloseOnScroll";
import {
    TOURNAMENT_ROLES,
    TOURNAMENT_ROLES_MAP,
} from "@/shared/types/models/Tournament";
import { TOURNAMENT_ROLES_VALUE } from "@/shared/constants/roles";
import { UserModel } from "@/shared/types/models/User";
import Link from "next/link";
import s from "./style.module.scss";

interface ModeratorsPageProps {
    params: { tournamentId: string };
}

const ROLE_ITEMS = [
    {
        key: TOURNAMENT_ROLES_MAP.ORGANIZER,
        label: TOURNAMENT_ROLES_VALUE.ORGANIZER,
    },
    {
        key: TOURNAMENT_ROLES_MAP.MODERATOR,
        label: TOURNAMENT_ROLES_VALUE.MODERATOR,
    },
];

const getUserFullName = (user: Pick<UserModel, "name" | "surname">) =>
    [user.name, user.surname].filter(Boolean).join(" ");

const ModeratorsPage = ({ params: { tournamentId } }: ModeratorsPageProps) => {
    const { modal, message } = App.useApp();

    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch] = useDebounceValue(searchInput, 400);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [pendingUsers, setPendingUsers] = useState<UserModel[]>([]);
    const [assigningUserId, setAssigningUserId] = useState<number | null>(null);
    // Popup роли закрываем при прокрутке: иначе он остаётся у края экрана
    // и наезжает на фиксированную шапку сайта.
    const [roleMenuUserId, setRoleMenuUserId] = useState<number | null>(null);
    const [isCreatorSelectOpen, setIsCreatorSelectOpen] = useState(false);
    const searchRootRef = useRef<HTMLDivElement>(null);

    useCloseOnScroll(roleMenuUserId !== null, () =>
        setRoleMenuUserId(null),
    );
    useCloseOnScroll(isCreatorSelectOpen, () =>
        setIsCreatorSelectOpen(false),
    );

    const [creatorSearch, setCreatorSearch] = useDebounceValue("", 500);

    const { currentData: currentUser } = useGetCurrentUserQuery();
    const { currentData: tournament } = useGetTournamentByIdQuery({
        id: tournamentId,
    });
    const { currentData: tournamentRoles } = useGetTournamentRolesQuery({
        tournamentId,
    });
    const { isSystemAdmin, isTournamentOrganizer } =
        useTournamentRole(tournamentId);

    // Поиск пользователя для назначения роли.
    const { currentData: usersData, isFetching: isUsersFetching } =
        useGetAllUsersQuery(
            { search: debouncedSearch.trim(), per_page: 20 },
            {
                skip: debouncedSearch.trim().length < 2,
                refetchOnMountOrArgChange: true,
            },
        );
    // Отдельный поиск для смены создателя турнира.
    const { currentData: creatorUsersData, isFetching: isCreatorUsersFetching } =
        useGetAllUsersQuery(
            { search: creatorSearch },
            {
                skip: !creatorSearch || creatorSearch.length < 1,
                refetchOnMountOrArgChange: true,
            },
        );

    const [assignRole] = useAssignTournamentRoleMutation();
    const [setCreator] = useSetTournamentCreatorMutation();

    // Закрываем выпадающий список поиска по клику вне компонента.
    useEffect(() => {
        const handleMouseDown = (event: MouseEvent) => {
            if (!searchRootRef.current?.contains(event.target as Node)) {
                setIsSearchOpen(false);
            }
        };

        document.addEventListener("mousedown", handleMouseDown);
        return () =>
            document.removeEventListener("mousedown", handleMouseDown);
    }, []);

    const excludedUserIds = useMemo(() => {
        const excluded = new Set<number>();

        (tournamentRoles?.payload ?? []).forEach((role) => {
            excluded.add(role.user.id);
        });
        pendingUsers.forEach((user) => {
            excluded.add(user.id);
        });
        if (currentUser?.id) {
            excluded.add(currentUser.id);
        }
        if (tournament?.creator?.id) {
            excluded.add(tournament.creator.id);
        }

        return excluded;
    }, [
        tournamentRoles?.payload,
        pendingUsers,
        currentUser?.id,
        tournament?.creator?.id,
    ]);

    const foundUsers = useMemo(
        () =>
            (usersData?.payload ?? []).filter(
                (user) => !excludedUserIds.has(user.id),
            ),
        [usersData?.payload, excludedUserIds],
    );

    const creatorOptions = useMemo(
        () =>
            (creatorUsersData?.payload ?? [])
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
        [creatorUsersData?.payload, tournament?.creator?.id],
    );

    const canTransferCreator =
        isSystemAdmin || tournament?.creator?.id === currentUser?.id;

    const handleCreatorSearch = useCallback(
        (value: string) => setCreatorSearch(value),
        [],
    );

    const addPendingUser = (user: UserModel) => {
        setPendingUsers((members) => [...members, user]);
        setSearchInput("");
        setIsSearchOpen(false);
    };

    const removePendingUser = (userId: number) => {
        setPendingUsers((members) =>
            members.filter((member) => member.id !== userId),
        );
    };

    const handleRoleAssign = (user: UserModel, role: TOURNAMENT_ROLES) => {
        setAssigningUserId(user.id);
        assignRole({
            tournamentId,
            user_id: String(user.id),
            role_type: role,
        })
            .then((res) => {
                if ("data" in res) {
                    message.success(
                        `Пользователю выданы полномочия: ${TOURNAMENT_ROLES_VALUE[
                            role
                        ].toLowerCase()}`,
                    );
                    removePendingUser(user.id);
                }
                if ("error" in res && res.error) {
                    getErrorMessage(res.error, message);
                }
            })
            .finally(() => setAssigningUserId(null));
    };

    const handleCreatorChange = (value: number) => {
        if (!value || value === tournament?.creator?.id) {
            return;
        }
        setCreatorSearch("");
        const selected = creatorUsersData?.payload.find(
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
                        open={isCreatorSelectOpen}
                        onDropdownVisibleChange={setIsCreatorSelectOpen}
                        onChange={handleCreatorChange}
                        placeholder="Сменить создателя"
                        onSearch={handleCreatorSearch}
                        showSearch={true}
                        style={{ width: "100%", marginTop: 12 }}
                        options={creatorOptions}
                        filterOption={() => true}
                        notFoundContent={
                            isCreatorUsersFetching ? (
                                <Spin size="small" />
                            ) : null
                        }
                    />
                    <Divider />
                </>
            )}

            <Typography.Title level={5}>Назначить роль</Typography.Title>
            <div className={s.searchRoot} ref={searchRootRef}>
                <Input
                    prefix={<SearchOutlined />}
                    size={"large"}
                    placeholder={"Начните вводить никнейм"}
                    value={searchInput}
                    onChange={(event) => {
                        setSearchInput(event.target.value);
                        setIsSearchOpen(true);
                    }}
                    onFocus={() => setIsSearchOpen(true)}
                    allowClear
                />

                {isSearchOpen && searchInput.trim().length >= 2 && (
                    <div className={s.searchDropdown}>
                        {isUsersFetching && (
                            <div className={s.searchState}>
                                <Spin size={"small"} />
                            </div>
                        )}

                        {!isUsersFetching && foundUsers.length === 0 && (
                            <div className={s.searchState}>
                                <Empty
                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                    description={"Пользователи не найдены"}
                                />
                            </div>
                        )}

                        {!isUsersFetching &&
                            foundUsers.map((user) => (
                                <div
                                    className={s.resultRow}
                                    key={user.id}
                                    role={"button"}
                                    tabIndex={0}
                                    onClick={() => addPendingUser(user)}
                                    onKeyDown={(event) => {
                                        if (
                                            event.key === "Enter" ||
                                            event.key === " "
                                        ) {
                                            event.preventDefault();
                                            addPendingUser(user);
                                        }
                                    }}
                                >
                                    <Avatar
                                        src={user.photo_url ?? userMock.avatar}
                                    />
                                    <div className={s.resultInfo}>
                                        <div className={s.resultName}>
                                            {user.username}
                                        </div>
                                        <div className={s.resultUsername}>
                                            {getUserFullName(user)}
                                        </div>
                                    </div>
                                </div>
                            ))}
                    </div>
                )}
            </div>

            {pendingUsers.length > 0 && (
                <div className={s.pendingList}>
                    {pendingUsers.map((user) => (
                        <div className={s.pendingRow} key={user.id}>
                            <Avatar src={user.photo_url ?? userMock.avatar} />
                            <div className={s.pendingInfo}>
                                <div className={s.pendingName}>
                                    {user.username}
                                </div>
                                <div className={s.pendingUsername}>
                                    {getUserFullName(user)}
                                </div>
                            </div>
                            <Dropdown
                                trigger={["click"]}
                                open={roleMenuUserId === user.id}
                                onOpenChange={(open) =>
                                    setRoleMenuUserId(open ? user.id : null)
                                }
                                disabled={assigningUserId === user.id}
                                menu={{
                                    items: ROLE_ITEMS,
                                    onClick: ({ key }) => {
                                        setRoleMenuUserId(null);
                                        handleRoleAssign(
                                            user,
                                            key as TOURNAMENT_ROLES,
                                        );
                                    },
                                }}
                            >
                                <Button
                                    size={"small"}
                                    className={s.roleButton}
                                    loading={assigningUserId === user.id}
                                >
                                    Выберите роль
                                </Button>
                            </Dropdown>
                            <Button
                                type={"text"}
                                icon={<CloseOutlined />}
                                aria-label={"Удалить пользователя"}
                                onClick={() => removePendingUser(user.id)}
                            />
                        </div>
                    ))}
                </div>
            )}

            <div className={s.hint}>
                <div>
                    Организаторы — пользователи, которые смогут управлять
                    турниром и назначать роли.
                </div>
                <div>
                    Модераторы — пользователи, которые смогут помогать с
                    проведением турнира.
                </div>
            </div>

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
