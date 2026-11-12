"use client";

import { useGetAllUsersQuery } from "@/services/User/user";
import { useDebounceValue } from "usehooks-ts";
import { Avatar, List, Select, Spin } from "antd";
import { useEffect, useMemo, useState } from "react";
import { userMock } from "@/shared/constants/userMock";
import { UserModel } from "@/shared/types/models/User";

interface TournamentStaffSelectProps {
    value?: Array<number | undefined>;
    onChange?: (value: number[]) => void;
    placeholder?: string;
    /** Не показывать в списке этих пользователей (например, создателя). */
    excludeUserIds?: number[];
}

/**
 * Поиск пользователей и выбор нескольких человек для ролей турнира.
 * Ищем на сервере: список пользователей большой, а в выпадающем списке
 * показываем только первые результаты.
 */
export const TournamentStaffSelect = ({
    value = [],
    onChange,
    placeholder,
    excludeUserIds = [],
}: TournamentStaffSelectProps) => {
    const [search, setSearch] = useDebounceValue("", 400);
    const [knownUsers, setKnownUsers] = useState<Record<number, UserModel>>({});

    const { currentData, isFetching } = useGetAllUsersQuery(
        { search: search.trim(), per_page: 20 },
        {
            skip: search.trim().length < 2,
            refetchOnMountOrArgChange: true,
        },
    );

    const selectedIds = useMemo(
        () =>
            value.filter((id): id is number => typeof id === "number"),
        [value],
    );

    const excluded = useMemo(
        () => new Set(excludeUserIds.filter(Boolean)),
        [excludeUserIds],
    );

    const visibleUsers = useMemo(
        () =>
            (currentData?.payload ?? []).filter(
                (user) => !excluded.has(user.id),
            ),
        [currentData?.payload, excluded],
    );

    // Запоминаем выбранных пользователей: при новом поиске результаты
    // меняются, но подписи уже выбранных не должны пропадать.
    useEffect(() => {
        if (!visibleUsers.length) {
            return;
        }

        setKnownUsers((previous) => {
            const next = { ...previous };
            visibleUsers.forEach((user) => {
                if (selectedIds.includes(user.id)) {
                    next[user.id] = user;
                }
            });
            return next;
        });
    }, [selectedIds, visibleUsers]);

    const options = useMemo(() => {
        const users = new Map<number, UserModel>();

        selectedIds.forEach((id) => {
            if (knownUsers[id]) {
                users.set(id, knownUsers[id]);
            }
        });
        visibleUsers.forEach((user) => users.set(user.id, user));

        return Array.from(users.values()).map((user) => ({
            value: user.id,
            label: (
                <List>
                    <List.Item>
                        <List.Item.Meta
                            avatar={
                                <Avatar
                                    src={user.photo_url ?? userMock.avatar}
                                />
                            }
                            title={user.username}
                            description={user.email}
                        />
                    </List.Item>
                </List>
            ),
        }));
    }, [knownUsers, selectedIds, visibleUsers]);

    return (
        <Select
            mode={"multiple"}
            value={selectedIds}
            onChange={(nextValue: number[]) => onChange?.(nextValue)}
            options={options}
            placeholder={placeholder}
            filterOption={false}
            onSearch={setSearch}
            loading={isFetching}
            notFoundContent={
                isFetching ? (
                    <Spin size={"small"} />
                ) : search.trim().length < 2 ? (
                    "Введите минимум 2 символа"
                ) : (
                    "Пользователи не найдены"
                )
            }
            style={{ width: "100%" }}
        />
    );
};
