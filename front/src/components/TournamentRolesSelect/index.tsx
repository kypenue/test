"use client";

import { useGetAllUsersQuery } from "@/services/User/user";
import { useDebounceValue } from "usehooks-ts";
import {
    App,
    Avatar,
    Button,
    Empty,
    Input,
    Segmented,
    Spin,
} from "antd";
import { CloseOutlined, SearchOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { userMock } from "@/shared/constants/userMock";
import { UserModel } from "@/shared/types/models/User";
import { TOURNAMENT_ROLES } from "@/shared/types/models/Tournament";
import s from "./style.module.scss";

const MAX_STAFF_MEMBERS = 15;

const ROLE_OPTIONS = [
    { label: "Организатор", value: "ORGANIZER" },
    { label: "Модератор", value: "MODERATOR" },
];

export interface TournamentStaffMember {
    user_id: number;
    role_type: TOURNAMENT_ROLES;
    username: string;
    name?: string | null;
    surname?: string | null;
    photo_url?: string | null;
}

interface TournamentRolesSelectProps {
    value?: TournamentStaffMember[];
    onChange?: (value: TournamentStaffMember[]) => void;
    /** Не показывать в поиске этих пользователей (например, создателя). */
    excludeUserIds?: number[];
}

const getUserTitle = (user: Pick<UserModel, "name" | "surname" | "username">) =>
    [user.name, user.surname].filter(Boolean).join(" ") || user.username;

/**
 * Выбор ролей турнира: поиск пользователя и назначение ему роли
 * «Организатор» или «Модератор». Выбранные люди показываются под строкой
 * поиска, роль можно поменять или удалить пользователя.
 */
export const TournamentRolesSelect = ({
    value = [],
    onChange,
    excludeUserIds = [],
}: TournamentRolesSelectProps) => {
    const { message } = App.useApp();
    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch] = useDebounceValue(searchInput, 400);
    const [isOpen, setIsOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    const { currentData, isFetching } = useGetAllUsersQuery(
        { search: debouncedSearch.trim(), per_page: 20 },
        {
            skip: debouncedSearch.trim().length < 2,
            refetchOnMountOrArgChange: true,
        },
    );

    const excludedIds = useMemo(
        () => new Set(excludeUserIds.filter(Boolean)),
        [excludeUserIds],
    );

    const selectedIds = useMemo(
        () => new Set(value.map((member) => member.user_id)),
        [value],
    );

    const foundUsers = useMemo(
        () =>
            (currentData?.payload ?? []).filter(
                (user) =>
                    !excludedIds.has(user.id) && !selectedIds.has(user.id),
            ),
        [currentData?.payload, excludedIds, selectedIds],
    );

    // Закрываем выпадающий список по клику вне компонента.
    useEffect(() => {
        const handleMouseDown = (event: MouseEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleMouseDown);
        return () => document.removeEventListener("mousedown", handleMouseDown);
    }, []);

    const addMember = (user: UserModel, roleType: TOURNAMENT_ROLES) => {
        if (value.length >= MAX_STAFF_MEMBERS) {
            message.error(
                `Можно добавить не более ${MAX_STAFF_MEMBERS} пользователей`,
            );
            return;
        }

        onChange?.([
            ...value,
            {
                user_id: user.id,
                role_type: roleType,
                username: user.username,
                name: user.name ?? null,
                surname: user.surname ?? null,
                photo_url: user.photo_url ?? null,
            },
        ]);
        setSearchInput("");
        setIsOpen(false);
    };

    const updateRole = (userId: number, roleType: TOURNAMENT_ROLES) => {
        onChange?.(
            value.map((member) =>
                member.user_id === userId
                    ? { ...member, role_type: roleType }
                    : member,
            ),
        );
    };

    const removeMember = (userId: number) => {
        onChange?.(value.filter((member) => member.user_id !== userId));
    };

    return (
        <div className={s.root} ref={rootRef}>
            <div className={s.searchWrap}>
                <Input
                    prefix={<SearchOutlined />}
                    size={"large"}
                    placeholder={"Начните вводить никнейм"}
                    value={searchInput}
                    onChange={(event) => {
                        setSearchInput(event.target.value);
                        setIsOpen(true);
                    }}
                    onFocus={() => setIsOpen(true)}
                    allowClear
                />

                {isOpen && searchInput.trim().length >= 2 && (
                    <div className={s.dropdown}>
                        {isFetching && (
                            <div className={s.dropdownState}>
                                <Spin size={"small"} />
                            </div>
                        )}

                        {!isFetching && foundUsers.length === 0 && (
                            <div className={s.dropdownState}>
                                <Empty
                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                    description={"Пользователи не найдены"}
                                />
                            </div>
                        )}

                        {!isFetching &&
                            foundUsers.map((user) => (
                                <div className={s.resultRow} key={user.id}>
                                    <Avatar
                                        src={user.photo_url ?? userMock.avatar}
                                    />
                                    <div className={s.resultInfo}>
                                        <div className={s.resultName}>
                                            {getUserTitle(user)}
                                        </div>
                                        <div className={s.resultUsername}>
                                            @{user.username}
                                        </div>
                                    </div>
                                    <div className={s.resultActions}>
                                        <Button
                                            size={"small"}
                                            onClick={() =>
                                                addMember(
                                                    user,
                                                    "ORGANIZER",
                                                )
                                            }
                                        >
                                            Организатор
                                        </Button>
                                        <Button
                                            size={"small"}
                                            onClick={() =>
                                                addMember(
                                                    user,
                                                    "MODERATOR",
                                                )
                                            }
                                        >
                                            Модератор
                                        </Button>
                                    </div>
                                </div>
                            ))}
                    </div>
                )}
            </div>

            {value.length > 0 && (
                <div className={s.members}>
                    {value.map((member) => (
                        <div className={s.memberRow} key={member.user_id}>
                            <Avatar
                                src={member.photo_url ?? userMock.avatar}
                            />
                            <div className={s.memberInfo}>
                                <div className={s.memberName}>
                                    {[member.name, member.surname]
                                        .filter(Boolean)
                                        .join(" ") || member.username}
                                </div>
                                <div className={s.memberUsername}>
                                    @{member.username}
                                </div>
                            </div>
                            <Segmented
                                size={"small"}
                                options={ROLE_OPTIONS}
                                value={member.role_type}
                                onChange={(role) =>
                                    updateRole(
                                        member.user_id,
                                        role as TOURNAMENT_ROLES,
                                    )
                                }
                            />
                            <Button
                                type={"text"}
                                icon={<CloseOutlined />}
                                aria-label={"Удалить пользователя"}
                                onClick={() => removeMember(member.user_id)}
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
        </div>
    );
};
