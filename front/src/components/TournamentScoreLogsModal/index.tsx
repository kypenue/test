"use client";

import { Empty, Modal, Select, Table, Tag, Typography } from "antd";
import { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
    MatchScoreLogItem,
    useGetMatchScoreLogMatchesQuery,
    useGetMatchScoreLogsQuery,
} from "@/services/Tournament/scoreLogs";
import s from "./style.module.scss";

interface TournamentScoreLogsModalProps {
    tournamentId: string;
    open: boolean;
    onClose: () => void;
}

const ACTION_LABELS: Record<string, string> = {
    PLAYER_RESULT: "Ввод результата игроком",
    PLAYER_CONFIRMATION: "Подтверждение результата",
    CONTRADICTION: "Расхождение счётов",
    ORGANIZER_CHANGE: "Изменение организатором",
    AUTO_CONFIRM: "Автоподтверждение",
    TECHNICAL: "Технический результат",
};

const STATUS_LABELS: Record<string, string> = {
    INITIAL_ACTIVE: "Ожидает результата",
    INITIAL_DISABLED: "Отключён",
    WAITING_CONFIRMATION_FROM_HOME_PLAYER: "Ждёт подтверждения хозяина",
    WAITING_CONFIRMATION_FROM_GUEST_PLAYER: "Ждёт подтверждения гостя",
    CONTRADICTION_IN_RESULT: "Расхождение счётов",
    CONFIRMED: "Подтверждён",
    NOT_NECESSARY: "Не требуется",
    CONFIRMED_BY_CRON: "Подтверждён автоматически",
    CONFIRMED_BY_ORGANIZER: "Подтверждён организатором",
    ADVANTAGE: "Фора",
};

const ROLE_LABELS: Record<string, string> = {
    SYSTEM: "Система",
    PLAYER: "Игрок",
    CREATOR: "Создатель турнира",
    ADMIN: "Администратор сайта",
    ORGANIZER: "Организатор",
    MODERATOR: "Модератор",
    COMMUNITY_ORGANIZER: "Организатор пространства",
    COMMUNITY_MODERATOR: "Модератор пространства",
};

const formatScore = (
    home: number | null | undefined,
    guest: number | null | undefined,
) => {
    if (home === null || home === undefined || guest === null || guest === undefined) {
        return "—";
    }
    return `${home}:${guest}`;
};

const formatStatus = (status: string | null | undefined) =>
    status ? STATUS_LABELS[status] ?? status : "—";

export const TournamentScoreLogsModal = ({
    tournamentId,
    open,
    onClose,
}: TournamentScoreLogsModalProps) => {
    const [page, setPage] = useState(1);
    const [matchId, setMatchId] = useState<string | undefined>(undefined);
    const perPage = 20;
    const searchParams = useSearchParams();
    const query = searchParams.toString();
    const querySuffix = query ? `?${query}` : "";

    const getMatchHref = (record: MatchScoreLogItem) => {
        const seriesKey = record.series_number ?? record.series_id ?? "";
        const matchKey = record.match_number ?? record.match_id;
        return `/tournaments/${tournamentId}/series/${seriesKey}/match/${matchKey}${querySuffix}`;
    };

    const { data: matches } = useGetMatchScoreLogMatchesQuery(
        { tournamentId },
        { skip: !open },
    );

    const { data, isFetching } = useGetMatchScoreLogsQuery(
        {
            tournamentId,
            page,
            per_page: perPage,
            ...(matchId ? { match_id: matchId } : {}),
        },
        { skip: !open, refetchOnMountOrArgChange: true },
    );

    const matchOptions = useMemo(
        () =>
            (matches ?? []).map((match) => ({
                value: match.id,
                label: `Серия ${match.series_number ?? "—"} · Матч ${
                    match.match_number ?? "—"
                } — ${match.home_player_name ?? "?"} vs ${
                    match.guest_player_name ?? "?"
                }`,
            })),
        [matches],
    );

    const columns: ColumnsType<MatchScoreLogItem> = [
        {
            title: "Время",
            dataIndex: "created_at",
            width: 140,
            render: (value: string | null) =>
                value ? dayjs(value).format("DD.MM.YYYY HH:mm:ss") : "—",
        },
        {
            title: "Кто",
            key: "user",
            width: 170,
            render: (_, record) => (
                <div>
                    <div>
                        {record.user_id
                            ? record.username ||
                              record.user_full_name ||
                              `Пользователь #${record.user_id}`
                            : "Система"}
                    </div>
                    {record.user_role && (
                        <Typography.Text type="secondary">
                            {ROLE_LABELS[record.user_role] ?? record.user_role}
                        </Typography.Text>
                    )}
                </div>
            ),
        },
        {
            title: "Матч",
            key: "match",
            width: 310,
            render: (_, record) => (
                <div className={s.matchCell}>
                    <Link
                        href={getMatchHref(record)}
                        className={s.matchLink}
                        onClick={onClose}
                        title="Перейти к матчу"
                    >
                        Серия {record.series_number ?? "—"} · Матч{" "}
                        {record.match_number ?? "—"}
                    </Link>
                    <Typography.Text
                        type="secondary"
                        className={s.players}
                    >
                        {record.home_player_name ?? "?"} vs{" "}
                        {record.guest_player_name ?? "?"}
                    </Typography.Text>
                </div>
            ),
        },
        {
            title: "Действие",
            dataIndex: "action",
            width: 190,
            render: (value: string) => (
                <Tag>{ACTION_LABELS[value] ?? value}</Tag>
            ),
        },
        {
            title: "Счёт",
            key: "score",
            width: 130,
            render: (_, record) => (
                <div>
                    <div>
                        {formatScore(
                            record.old_home_score,
                            record.old_guest_score,
                        )}{" "}
                        →{" "}
                        {formatScore(
                            record.new_home_score,
                            record.new_guest_score,
                        )}
                    </div>
                </div>
            ),
        },
        {
            title: "Статус",
            key: "status",
            width: 210,
            render: (_, record) => (
                <div>
                    <div>{formatStatus(record.old_status)}</div>
                    <Typography.Text type="secondary">
                        → {formatStatus(record.new_status)}
                    </Typography.Text>
                </div>
            ),
        },
    ];

    return (
        <Modal
            title="Логи турнира"
            open={open}
            onCancel={onClose}
            footer={null}
            width={1240}
            destroyOnClose={false}
        >
            <div className={s.filters}>
                <Typography.Text type="secondary">
                    Фильтр по матчу:
                </Typography.Text>
                <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Все матчи"
                    style={{ width: "100%", maxWidth: 620 }}
                    value={matchId}
                    options={matchOptions}
                    onChange={(value) => {
                        setMatchId(value);
                        setPage(1);
                    }}
                />
            </div>
            <Table<MatchScoreLogItem>
                rowKey="id"
                size="small"
                className={s.table}
                columns={columns}
                dataSource={data?.payload ?? []}
                loading={isFetching}
                scroll={{ x: 1150 }}
                locale={{
                    emptyText: (
                        <Empty description="Записей пока нет. История изменений счёта до внедрения журнала недоступна — новые изменения будут появляться здесь." />
                    ),
                }}
                pagination={{
                    current: page,
                    pageSize: perPage,
                    total: data?.total_count ?? 0,
                    showSizeChanger: false,
                    onChange: (nextPage) => setPage(nextPage),
                }}
            />
        </Modal>
    );
};
