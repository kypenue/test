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
import React, { useEffect, useState } from "react";
import { Reorder, useDragControls } from "framer-motion";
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

type LinkRowProps = {
    entry: LinkEntry;
    index: number;
    error?: string;
    autoFocus: boolean;
    onChange: (id: string, url: string) => void;
    onRemove: (id: string) => void;
    onMove: (from: number, to: number) => void;
};

/** Одна плашка ссылки. Перетаскивание начинается только за ручку. */
const LinkRow = ({
    entry,
    index,
    error,
    autoFocus,
    onChange,
    onRemove,
    onMove,
}: LinkRowProps) => {
    const dragControls = useDragControls();

    return (
        <Reorder.Item
            value={entry}
            as="div"
            className={s.row}
            dragListener={false}
            dragControls={dragControls}
            whileDrag={{
                scale: 1.015,
                boxShadow: "0 14px 28px rgba(0, 0, 0, 0.38)",
                cursor: "grabbing",
            }}
            transition={{ layout: { duration: 0.22, ease: "easeOut" } }}
        >
            <Tooltip
                title="Перетащите, чтобы изменить порядок"
                placement="topLeft"
            >
                <button
                    type="button"
                    className={s.handle}
                    aria-label="Переместить ссылку"
                    onPointerDown={(event) => {
                        dragControls.start(event);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "ArrowUp") {
                            event.preventDefault();
                            onMove(index, index - 1);
                        }
                        if (event.key === "ArrowDown") {
                            event.preventDefault();
                            onMove(index, index + 1);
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
                    autoFocus={autoFocus}
                    status={error ? "error" : undefined}
                    aria-label={`Ссылка ${index + 1}`}
                    title={
                        entry.url
                            ? getSocialNetworkLabel(entry.url)
                            : undefined
                    }
                    onChange={(event) => onChange(entry.id, event.target.value)}
                />
                {error && <div className={s.fieldError}>{error}</div>}
            </div>
            <Tooltip title="Удалить ссылку" placement="topRight">
                <Button
                    type="text"
                    danger
                    className={s.deleteButton}
                    icon={<DeleteOutlined />}
                    aria-label="Удалить ссылку"
                    onClick={() => onRemove(entry.id)}
                />
            </Tooltip>
        </Reorder.Item>
    );
};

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
    const [focusId, setFocusId] = useState<string | null>(null);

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
                <Flex
                    align="center"
                    justify="space-between"
                    gap={8}
                    wrap="wrap"
                >
                    <Typography.Text strong>
                        Добавленные ссылки
                    </Typography.Text>
                    <Typography.Text type="secondary">
                        {entries.length} / {SOCIAL_LINKS_LIMIT}
                    </Typography.Text>
                </Flex>

                {entries.length === 0 && (
                    <Typography.Paragraph
                        type="secondary"
                        style={{ margin: "12px 0" }}
                    >
                        Пока нет добавленных ссылок.
                    </Typography.Paragraph>
                )}

                <Reorder.Group
                    axis="y"
                    as="div"
                    className={s.list}
                    values={entries}
                    onReorder={(next) => setEntries(next)}
                >
                    {entries.map((entry, index) => (
                        <LinkRow
                            key={entry.id}
                            entry={entry}
                            index={index}
                            error={errors[entry.id]}
                            autoFocus={focusId === entry.id}
                            onChange={changeEntry}
                            onRemove={removeEntry}
                            onMove={moveEntry}
                        />
                    ))}
                </Reorder.Group>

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
