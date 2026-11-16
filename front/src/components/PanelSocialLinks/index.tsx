"use client";

import {
    App,
    Button,
    Divider,
    Flex,
    Input,
    Skeleton,
    Tooltip,
    Typography,
} from "antd";
import {
    DeleteOutlined,
    HolderOutlined,
    LinkOutlined,
    PlusOutlined,
} from "@ant-design/icons";
import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
    useGetCurrentUserQuery,
    useUpdateUserMutation,
} from "@/services/User/user";
import { ConnectTelegram } from "@/components/ConnectTelegram";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import {
    getSocialNetworkLabel,
    normalizeSocialUrl,
    SOCIAL_LINKS_LIMIT,
    validateSocialUrl,
} from "@/shared/lib/socialLinks";
import s from "./style.module.scss";

type LinkEntry = {
    id: string;
    url: string;
};

let idCounter = 0;
const makeId = () => `social-${Date.now().toString(36)}-${idCounter++}`;

/**
 * «Добавлятор» ссылок на соцсети: Telegram остаётся верифицируемым полем,
 * а остальные ссылки можно добавлять, удалять и менять местами.
 */
export const PanelSocialLinks = () => {
    const { message } = App.useApp();
    const { currentData: user, isLoading } = useGetCurrentUserQuery();
    const [updateUser, { isLoading: isSaving }] = useUpdateUserMutation();

    const [entries, setEntries] = useState<LinkEntry[]>([]);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isInitialized, setIsInitialized] = useState(false);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [focusId, setFocusId] = useState<string | null>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const dragIndexRef = useRef<number | null>(null);

    useEffect(() => {
        if (!isInitialized && user) {
            setEntries(
                (user.social_links ?? []).map((url: string) => ({
                    id: makeId(),
                    url,
                })),
            );
            setIsInitialized(true);
        }
    }, [isInitialized, user]);

    const limitReached = entries.length >= SOCIAL_LINKS_LIMIT;

    const addEntry = () => {
        if (limitReached) return;
        const entry = { id: makeId(), url: "" };
        setEntries((previous) => [...previous, entry]);
        setFocusId(entry.id);
    };

    const removeEntry = (id: string) => {
        setEntries((previous) => previous.filter((entry) => entry.id !== id));
        setErrors((previous) => {
            const next = { ...previous };
            delete next[id];
            return next;
        });
    };

    const changeEntry = (id: string, url: string) => {
        setEntries((previous) =>
            previous.map((entry) =>
                entry.id === id ? { ...entry, url } : entry,
            ),
        );
        setErrors((previous) => {
            if (!previous[id]) return previous;
            const next = { ...previous };
            delete next[id];
            return next;
        });
    };

    const moveEntry = (from: number, to: number) => {
        setEntries((previous) => {
            if (to < 0 || to >= previous.length || from === to) {
                return previous;
            }
            const next = [...previous];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next;
        });
    };

    const handlePointerDown = (
        event: React.PointerEvent<HTMLButtonElement>,
        index: number,
    ) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragIndexRef.current = index;
        setDraggingId(entries[index]?.id ?? null);
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (dragIndexRef.current === null) return;
        const element = document.elementFromPoint(
            event.clientX,
            event.clientY,
        );
        const row = element?.closest<HTMLElement>("[data-social-row]");
        if (!row) return;
        const to = Number(row.dataset.socialRow);
        if (!Number.isInteger(to) || to === dragIndexRef.current) return;

        const movedId = entries[dragIndexRef.current]?.id ?? null;
        const from = dragIndexRef.current;
        setEntries((previous) => {
            const next = [...previous];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next;
        });
        dragIndexRef.current = to;
        setDraggingId(movedId);
    };

    const handlePointerUp = (
        event: React.PointerEvent<HTMLButtonElement>,
    ) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        dragIndexRef.current = null;
        setDraggingId(null);
    };

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!user) return;

        const nextErrors: Record<string, string> = {};
        const links: string[] = [];

        entries.forEach((entry) => {
            if (!entry.url.trim()) {
                nextErrors[entry.id] = "Укажите ссылку";
                return;
            }
            const error = validateSocialUrl(entry.url);
            if (error) {
                nextErrors[entry.id] = error;
                return;
            }
            const normalized = normalizeSocialUrl(entry.url);
            if (links.includes(normalized)) {
                nextErrors[entry.id] = "Эта ссылка уже добавлена";
                return;
            }
            links.push(normalized);
        });

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        updateUser({ id: user.id, social_links: links }).then((res) => {
            if ("data" in res && res.data) {
                message.success("Ссылки сохранены");
                setEntries(links.map((url) => ({ id: makeId(), url })));
                setErrors({});
            }
            if ("error" in res && res.error) {
                getErrorMessage(res.error, message);
            }
        });
    };

    const handleReset = () => {
        setEntries(
            (user?.social_links ?? []).map((url: string) => ({
                id: makeId(),
                url,
            })),
        );
        setErrors({});
    };

    if (isLoading && !user) {
        return <Skeleton active paragraph={{ rows: 4 }} />;
    }

    return (
        <div>
            {/* Telegram живёт вне формы ссылок: у него собственное
                подтверждение, а Enter в поле не должен сохранять список. */}
            <ConnectTelegram />
            <Divider />
            <form onSubmit={handleSubmit}>
            <Flex align="center" justify="space-between" gap={8} wrap="wrap">
                <Typography.Text strong>Добавленные ссылки</Typography.Text>
                <Typography.Text type="secondary">
                    {entries.length} / {SOCIAL_LINKS_LIMIT}
                </Typography.Text>
            </Flex>
            <Typography.Paragraph type="secondary" style={{ margin: "4px 0 12px" }}>
                Twitch и YouTube принимаются только как ссылки на канал.
            </Typography.Paragraph>

            {entries.length === 0 && (
                <Typography.Paragraph type="secondary">
                    Пока нет добавленных ссылок.
                </Typography.Paragraph>
            )}

            <div className={s.list} ref={listRef}>
                {entries.map((entry, index) => (
                    <div
                        key={entry.id}
                        data-social-row={index}
                        className={clsx(
                            s.row,
                            draggingId === entry.id && s.rowDragging,
                        )}
                    >
                        <Tooltip
                            title="Перетащите, чтобы изменить порядок"
                            placement="topLeft"
                        >
                            <button
                                type="button"
                                className={s.handle}
                                aria-label="Переместить ссылку"
                                onPointerDown={(event) =>
                                    handlePointerDown(event, index)
                                }
                                onPointerMove={handlePointerMove}
                                onPointerUp={handlePointerUp}
                                onPointerCancel={handlePointerUp}
                                onKeyDown={(event) => {
                                    if (event.key === "ArrowUp") {
                                        event.preventDefault();
                                        moveEntry(index, index - 1);
                                    }
                                    if (event.key === "ArrowDown") {
                                        event.preventDefault();
                                        moveEntry(index, index + 1);
                                    }
                                }}
                            >
                                <HolderOutlined />
                            </button>
                        </Tooltip>
                        <div className={s.field}>
                            <div className={s.fieldLabel}>URL ссылки</div>
                            <Input
                                size="large"
                                prefix={<LinkOutlined />}
                                placeholder="https://twitch.tv/nickname"
                                value={entry.url}
                                autoFocus={focusId === entry.id}
                                status={errors[entry.id] ? "error" : undefined}
                                aria-label={`Ссылка ${index + 1}`}
                                title={
                                    entry.url
                                        ? getSocialNetworkLabel(entry.url)
                                        : undefined
                                }
                                onChange={(event) =>
                                    changeEntry(entry.id, event.target.value)
                                }
                            />
                            {errors[entry.id] && (
                                <div className={s.fieldError}>
                                    {errors[entry.id]}
                                </div>
                            )}
                        </div>
                        <Tooltip title="Удалить ссылку" placement="topRight">
                            <Button
                                type="text"
                                danger
                                className={s.deleteButton}
                                icon={<DeleteOutlined />}
                                aria-label="Удалить ссылку"
                                onClick={() => removeEntry(entry.id)}
                            />
                        </Tooltip>
                    </div>
                ))}
            </div>

            <Flex
                justify="space-between"
                align="center"
                gap={8}
                wrap="wrap"
                className={s.footer}
            >
                <Tooltip
                    title={
                        limitReached
                            ? "Можно добавить до 5 ссылок."
                            : undefined
                    }
                >
                    <span>
                        <Button
                            type="dashed"
                            icon={<PlusOutlined />}
                            disabled={limitReached}
                            onClick={addEntry}
                            style={{ minWidth: 140 }}
                        >
                            Добавить
                        </Button>
                    </span>
                </Tooltip>
                <span>
                    <Button
                        type="primary"
                        htmlType="submit"
                        loading={isSaving}
                    >
                        Сохранить изменения
                    </Button>
                    <Button
                        onClick={handleReset}
                        disabled={isSaving}
                        style={{ marginLeft: 8 }}
                    >
                        Отменить изменения
                    </Button>
                </span>
            </Flex>
            </form>
        </div>
    );
};
