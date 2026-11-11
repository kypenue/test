// @ts-nocheck

import { App, Col, ConfigProvider, Form, Row, Typography } from "antd";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
    useCreateGamerMutation,
    useDeleteGamerMutation,
    useGetGamersQuery,
    useGetGamesQuery,
    useGetPlatformsQuery,
    useUpdateGamerMutation,
} from "@/services/Games/games";
import { GamersTableColumns } from "@/shared/types/models/Games";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";

import { MemoizedTable } from "@/components/MemoizedTable";

import { gamersColumns } from "./config";
import { LoginCell } from "./LoginCell";
import { EditableCell } from "./EditableCell";
import { ActionControls } from "./ActionControls";

import s from "./style.module.scss";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";

const { Title, Text } = Typography;

const MAX_GAME_ACCOUNTS = 12;

export const PanelGameAccounts = () => {
    const breakpoint = useBreakpoint();

    const { data: games, isLoading: isLoadingGames } = useGetGamesQuery();

    const { data: platforms, isLoading: isLoadingPlatforms } =
        useGetPlatformsQuery();

    const { data, isLoading } = useGetGamersQuery();
    const [create, createResponse] = useCreateGamerMutation();
    const [update, updateResponse] = useUpdateGamerMutation();
    const [deleteItem, deleteResponse] = useDeleteGamerMutation();

    const [form] = Form.useForm();
    const { message } = App.useApp();
    const [editingKey, setEditingKey] = useState(null);
    const [newData, setNewData] = useState(null);
    const isEditing = (record: Item) => record.id === editingKey;
    const isLimitReached = (data?.length ?? 0) >= MAX_GAME_ACCOUNTS;
    const isSaving = createResponse.isLoading || updateResponse.isLoading;

    const customizeRenderEmpty = () => (
        <div style={{ width: "100%" }}>
            <Title>Пока у вас нет игр</Title>
            <Text>
                Вы всегда можете взять и добавить то, во что вы играете!
            </Text>
        </div>
    );

    const onEdit = useCallback(
        (record: gamersColumns) => {
            setNewData(null);
            setEditingKey(record.id);
            form.setFieldsValue({
                game: record.game.id,
                platform: record.platform.id,
                login: record.login,
            });
        },
        [form],
    );

    const onCancel = useCallback(() => {
        form.resetFields();
        setEditingKey(null);
        setNewData(null);
    }, [form]);

    const onDelete = useCallback(
        (record: gamersColumns) => {
            const accountId = record?.id;

            // У новой, ещё не сохранённой строки нет id — удалять нечего.
            if (!accountId || accountId <= 0) {
                message.warning("Сначала сохраните игровой аккаунт");
                return;
            }

            deleteItem(String(accountId))
                .then((res) => {
                    if ("error" in res) {
                        return getErrorMessage(
                            res.error,
                            message,
                            "Ошибка при удалении данных",
                        );
                    }

                    message.success("Данные успешно удалены");
                    if (editingKey === accountId) {
                        form.resetFields();
                        setEditingKey(null);
                        setNewData(null);
                    }
                })
                .catch(() => message.error("Ошибка при удалении данных"));
        },
        [deleteItem, editingKey, form, message],
    );

    const onAdd = useCallback(() => {
        if ((data?.length ?? 0) >= MAX_GAME_ACCOUNTS) {
            message.warning(
                `Достигнут лимит игровых аккаунтов: ${MAX_GAME_ACCOUNTS}`,
            );
            return;
        }

        // Не подставляем данные прошлого аккаунта в новую строку.
        form.resetFields();
        setNewData({
            id: 0,
            game: null,
            platform: null,
            login: "",
        });
        setEditingKey(0);
    }, [data?.length, form, message]);

    const onSave = () => {
        form.validateFields()
            .then(() => {
                const saveData = form.getFieldsValue();
                const gameId = Number(saveData.game);
                const platformId = Number(saveData.platform);
                const login = String(saveData.login ?? "").trim();

                if (!gameId || !platformId) {
                    message.error("Выберите платформу и игру");
                    return;
                }
                if (!login) {
                    message.error("Введите никнейм");
                    return;
                }
                if (login.includes("@")) {
                    message.error("Недопустимый символ @");
                    return;
                }

                const isDuplicate = (data ?? []).some(
                    (item) =>
                        item.id !== editingKey &&
                        item.game?.id === gameId &&
                        item.platform?.id === platformId &&
                        item.login?.trim().toLowerCase() ===
                            login.toLowerCase(),
                );
                if (isDuplicate) {
                    message.error("Такой игровой аккаунт уже добавлен");
                    return;
                }

                if (editingKey === 0 && newData) {
                    if ((data?.length ?? 0) >= MAX_GAME_ACCOUNTS) {
                        message.warning(
                            `Достигнут лимит игровых аккаунтов: ${MAX_GAME_ACCOUNTS}`,
                        );
                        return;
                    }
                    create({
                        game_id: gameId,
                        platform_id: platformId,
                        login,
                    });
                } else {
                    update({
                        id: editingKey,
                        game_id: gameId,
                        platform_id: platformId,
                        login,
                    });
                }
            })
            .catch(() => {});
    };

    useEffect(() => {
        if (createResponse.isSuccess || updateResponse.isSuccess) {
            message.success("Данные успешно сохранены");
            form.resetFields();
            setEditingKey(null);
            setNewData(null);
        }
        if (createResponse.isError || updateResponse.isError) {
            getErrorMessage(
                createResponse.isError ? createResponse.error : updateResponse.error,
                message,
            );
        }
    }, [
        createResponse.isSuccess,
        createResponse.isError,
        updateResponse.isSuccess,
        updateResponse.isError,
        form,
        message,
    ]);

    const columns = useMemo(
        () =>
            gamersColumns
                .map((col) => {
                    return {
                        ...col,
                        onCell: (record: GamersTableColumns) => ({
                            record,
                            dataIndex: col.dataIndex,
                            title: col.title,
                            inputType: col.type,
                            gamesDictionary: games,
                            platformsDictionary: platforms,
                            editable: isEditing(record),
                        }),
                    };
                })
                .concat([
                    {
                        key: "login",
                        title: "EA ID",
                        dataIndex: "login",
                        width: "33%",
                        align: "center",
                        render: (_text, record) => (
                            <LoginCell
                                editable={isEditing(record)}
                                record={record}
                                dataIndex="login"
                                onEdit={onEdit}
                                onDelete={onDelete}
                            />
                        ),
                    },
                ]),
        [onEdit, onDelete, editingKey, games, platforms],
    );

    const mobileColumns = useMemo(
        () => [
            {
                key: "platform",
                title: "Игровые аккаунты",
                dataIndex: "platform",
                width: "100%",
                align: "center",
                render: (_, record) => (
                    <Row justify="end">
                        <Col span={24}>
                            <EditableCell
                                dataIndex="platform"
                                editable={isEditing(record)}
                                platformsDictionary={platforms}
                                gamesDictionary={games}
                                isMobile={!!breakpoint.xs}
                            >
                                {record.platform?.name}
                            </EditableCell>
                        </Col>
                        <Col span={24}>
                            <EditableCell
                                dataIndex="game"
                                editable={isEditing(record)}
                                platformsDictionary={platforms}
                                gamesDictionary={games}
                                isMobile={!!breakpoint.xs}
                            >
                                {record.game?.name}
                            </EditableCell>
                        </Col>
                        <Col span={24}>
                            <LoginCell
                                editable={isEditing(record)}
                                record={record}
                                dataIndex="login"
                                onEdit={onEdit}
                                onDelete={onDelete}
                                isMobile={!!breakpoint.xs}
                            />
                        </Col>
                    </Row>
                ),
            },
        ],
        [onEdit, onDelete, editingKey, games, platforms, breakpoint.xs],
    );

    const filteredData = useMemo(() => {
        if (newData) {
            if (data) {
                return data.concat([newData]);
            }
            return [newData];
        }

        return data;
    }, [data, newData]);

    return (
        <ConfigProvider>
            <Form form={form} component={false}>
                <MemoizedTable
                    className={s.table}
                    components={{
                        body: {
                            cell: EditableCell,
                        },
                    }}
                    bordered={breakpoint.xs}
                    dataSource={filteredData}
                    columns={
                        breakpoint.xs
                            ? mobileColumns
                            : filteredData?.length
                              ? columns
                              : []
                    }
                    pagination={false}
                    rowKey="id"
                    locale={{ emptyText: customizeRenderEmpty() }}
                />
                <ActionControls
                    onAdd={onAdd}
                    onSave={onSave}
                    onCancel={onCancel}
                    isEditing={editingKey !== null}
                    isSaving={isSaving}
                    isLimitReached={isLimitReached}
                />
            </Form>
        </ConfigProvider>
    );
};
