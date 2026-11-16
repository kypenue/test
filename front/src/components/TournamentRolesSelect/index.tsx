"use client";

import { useGetAllUsersQuery } from "@/services/User/user";
import { useDebounceValue } from "usehooks-ts";
import {
    App,
    Avatar,
    Button,
    Dropdown,
    Empty,
    Input,
    Spin,
} from "antd";
import { CloseOutlined, SearchOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFormContext } from "react-hook-form";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import { UserModel } from "@/shared/types/models/User";
import { TOURNAMENT_ROLES } from "@/shared/types/models/Tournament";
import { TOURNAMENT_ROLES_VALUE } from "@/shared/constants/roles";
import s from "./style.module.scss";

const MAX_STAFF_MEMBERS = 15;

const ROLE_ITEMS = [
    { key: "ORGANIZER", label: TOURNAMENT_ROLES_VALUE.ORGANIZER },
    { key: "MODERATOR", label: TOURNAMENT_ROLES_VALUE.MODERATOR },
];

export interface TournamentStaffMember {
    user_id: number;
    role_type?: TOURNAMENT_ROLES | null;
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

const getUserName = (user: Pick<UserModel, "name" | "surname">) =>
    [user.name, user.surname].filter(Boolean).join(" ");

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
    const { formState, clearErrors } = useFormContext();
    const showError = !!formState.errors.staff_roles;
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

    const addMember = (user: UserModel) => {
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
                role_type: null,
                username: user.username,
                name: user.name ?? null,
                surname: user.surname ?? null,
                photo_url: user.photo_url ?? null,
            },
        ]);
        setSearchInput("");
        setIsOpen(false);
    };

    const clearErrorIfRolesComplete = (
        members: TournamentStaffMember[],
    ) => {
        if (members.every((member) => member.role_type)) {
            clearErrors("staff_roles");
        }
    };

    const updateRole = (userId: number, roleType: TOURNAMENT_ROLES) => {
        const nextValue = value.map((member) =>
            member.user_id === userId
                ? { ...member, role_type: roleType }
                : member,
        );

        onChange?.(nextValue);
        clearErrorIfRolesComplete(nextValue);
    };

    const removeMember = (userId: number) => {
        const nextValue = value.filter(
            (member) => member.user_id !== userId,
        );

        onChange?.(nextValue);
        clearErrorIfRolesComplete(nextValue);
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
                                <div
                                    className={s.resultRow}
                                    key={user.id}
                                    role={"button"}
                                    tabIndex={0}
                                    onClick={() => addMember(user)}
                                    onKeyDown={(event) => {
                                        if (
                                            event.key === "Enter" ||
                                            event.key === " "
                                        ) {
                                            event.preventDefault();
                                            addMember(user);
                                        }
                                    }}
                                >
                                    <Avatar
                                        src={user.photo_url ?? getStaticImage()}
                                    />
                                    <div className={s.resultInfo}>
                                        <div className={s.resultName}>
                                            {user.username}
                                        </div>
                                        <div className={s.resultUsername}>
                                            {getUserName(user)}
                                        </div>
                                    </div>
                                </div>
                            ))}
                    </div>
                )}
            </div>

            {value.length > 0 && (
                <div className={s.members}>
                    {value.map((member) => (
                        <div
                            className={`${s.memberRow} ${
                                showError && !member.role_type
                                    ? s.memberRowError
                                    : ""
                            }`}
                            key={member.user_id}
                        >
                            <Avatar
                                src={member.photo_url ?? getStaticImage()}
                            />
                            <div className={s.memberInfo}>
                                <div className={s.memberName}>
                                    {member.username}
                                </div>
                                <div className={s.memberUsername}>
                                    {[member.name, member.surname]
                                        .filter(Boolean)
                                        .join(" ")}
                                </div>
                            </div>
                            <Dropdown
                                trigger={["click"]}
                                menu={{
                                    items: ROLE_ITEMS,
                                    selectedKeys: member.role_type
                                        ? [member.role_type]
                                        : [],
                                    onClick: ({ key }) =>
                                        updateRole(
                                            member.user_id,
                                            key as TOURNAMENT_ROLES,
                                        ),
                                }}
                            >
                                <Button
                                    size={"small"}
                                    className={`${s.roleButton} ${
                                        showError && !member.role_type
                                            ? s.roleButtonError
                                            : ""
                                    }`}
                                >
                                    {member.role_type
                                        ? TOURNAMENT_ROLES_VALUE[
                                              member.role_type
                                          ]
                                        : "Выберите роль"}
                                </Button>
                            </Dropdown>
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

            {showError && (
                <div className={s.roleError} role={"alert"}>
                    Выберите роль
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
