"use client";

import {
    useGetAllUsersQuery,
    useGetCurrentUserQuery,
} from "@/services/User/user";
import { useDebounceValue } from "usehooks-ts";
import {
    App,
    Button,
    Divider,
    Dropdown,
    Empty,
    Input,
    Spin,
    Typography,
} from "antd";
import { CloseOutlined, SearchOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { TournamentRoles } from "@/components/TournamentRoles";
import { UserAvatar } from "@/components/UserAvatar";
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
    const searchRootRef = useRef<HTMLDivElement>(null);
    const creatorRootRef = useRef<HTMLDivElement>(null);

    useCloseOnScroll(roleMenuUserId !== null, () =>
        setRoleMenuUserId(null),
    );

    // Смена создателя — такой же поиск с выпадающим списком, как и
    // назначение роли: обычный Select терял скроллбар при прокрутке.
    const [creatorSearchInput, setCreatorSearchInput] = useState("");
    const [debouncedCreatorSearch] = useDebounceValue(creatorSearchInput, 400);
    const [isCreatorSearchOpen, setIsCreatorSearchOpen] = useState(false);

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
            { search: debouncedCreatorSearch.trim(), per_page: 20 },
            {
                skip: debouncedCreatorSearch.trim().length < 2,
                refetchOnMountOrArgChange: true,
            },
        );

    const [assignRole] = useAssignTournamentRoleMutation();
    const [setCreator] = useSetTournamentCreatorMutation();

    // Закрываем выпадающие списки поиска по клику вне компонента.
    useEffect(() => {
        const handleMouseDown = (event: MouseEvent) => {
            if (!searchRootRef.current?.contains(event.target as Node)) {
                setIsSearchOpen(false);
            }
            if (!creatorRootRef.current?.contains(event.target as Node)) {
                setIsCreatorSearchOpen(false);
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

    const creatorCandidates = useMemo(
        () =>
            (creatorUsersData?.payload ?? []).filter(
                (option) => option.id !== tournament?.creator?.id,
            ),
        [creatorUsersData?.payload, tournament?.creator?.id],
    );

    // Смену создателя оставляем только у самой высокой роли:
    // системный администратор (все права) или текущий создатель турнира.
    const canTransferCreator =
        isSystemAdmin ||
        !!currentUser?.is_superuser ||
        tournament?.creator?.id === currentUser?.id;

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
        setCreatorSearchInput("");
        setIsCreatorSearchOpen(false);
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
                            <UserAvatar
                                photo={tournament.creator.photo_url}
                                size={40}
                            />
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
                            <UserAvatar size={40} />
                            <div className={s.creatorText}>
                                <span className={s.creatorName}>—</span>
                                <span className={s.creatorMeta}>
                                    Текущий создатель
                                </span>
                            </div>
                        </div>
                    )}
                    <div
                        className={`${s.searchRoot} ${s.creatorSearch}`}
                        ref={creatorRootRef}
                    >
                        <Input
                            prefix={<SearchOutlined />}
                            size={"large"}
                            placeholder={"Начните вводить никнейм"}
                            value={creatorSearchInput}
                            onChange={(event) => {
                                setCreatorSearchInput(event.target.value);
                                setIsCreatorSearchOpen(true);
                            }}
                            onFocus={() => setIsCreatorSearchOpen(true)}
                            allowClear
                        />

                        {isCreatorSearchOpen &&
                            creatorSearchInput.trim().length >= 2 && (
                                <div className={s.searchDropdown}>
                                    {isCreatorUsersFetching && (
                                        <div className={s.searchState}>
                                            <Spin size={"small"} />
                                        </div>
                                    )}

                                    {!isCreatorUsersFetching &&
                                        creatorCandidates.length === 0 && (
                                            <div className={s.searchState}>
                                                <Empty
                                                    image={
                                                        Empty.PRESENTED_IMAGE_SIMPLE
                                                    }
                                                    description={
                                                        "Пользователи не найдены"
                                                    }
                                                />
                                            </div>
                                        )}

                                    {!isCreatorUsersFetching &&
                                        creatorCandidates.map((user) => (
                                            <div
                                                className={s.resultRow}
                                                key={user.id}
                                                role={"button"}
                                                tabIndex={0}
                                                onClick={() =>
                                                    handleCreatorChange(user.id)
                                                }
                                                onKeyDown={(event) => {
                                                    if (
                                                        event.key === "Enter" ||
                                                        event.key === " "
                                                    ) {
                                                        event.preventDefault();
                                                        handleCreatorChange(
                                                            user.id,
                                                        );
                                                    }
                                                }}
                                            >
                                                <UserAvatar
                                                    photo={user.photo_url}
                                                />
                                                <div className={s.resultInfo}>
                                                    <div
                                                        className={
                                                            s.resultName
                                                        }
                                                    >
                                                        {user.username}
                                                    </div>
                                                    <div
                                                        className={
                                                            s.resultUsername
                                                        }
                                                    >
                                                        {user.email}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                </div>
                            )}
                    </div>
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
                                    <UserAvatar photo={user.photo_url} />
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
                            <UserAvatar photo={user.photo_url} />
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
