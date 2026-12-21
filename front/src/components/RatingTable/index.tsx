import { useEffect, useState } from "react";
import { Table } from "antd";
import Link from "next/link";
import { useGetLeaderboardQuery } from "@/services/Rating";
import { UserAvatar } from "@/components/UserAvatar";
import s from "./style.module.scss";

interface Props {
    gameId: number;
}

const COLUMNS = [
    {
        title: "#",
        dataIndex: "position",
    },
    {
        title: "Ник",
        dataIndex: "username",
        align: "center" as const,
        render: (username: string, record: { photo_url?: string | null }) => (
            <Link href={`/${username}`} className={s.userCell}>
                <UserAvatar photo={record.photo_url} size={32} />
                <span className={s.username}>{username}</span>
            </Link>
        ),
    },
    {
        title: "Рейтинг",
        dataIndex: "rating",
    },
    {
        title: "Количество игр",
        dataIndex: "games_count",
    },
];

export const RatingTable = ({ gameId }: Props) => {
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(100);

    const { data, isLoading, isFetching } = useGetLeaderboardQuery({
        game_id: gameId,
        page,
        per_page: pageSize,
    });

    const total = data?.total_count ?? 0;
    const lastPage = Math.max(1, Math.ceil(total / pageSize));

    useEffect(() => {
        if (!isLoading && !isFetching && data && page > lastPage) {
            setPage(lastPage);
        }
    }, [data, isLoading, isFetching, page, lastPage]);

    return (
        <Table
            dataSource={data?.payload ?? []}
            columns={COLUMNS}
            loading={isLoading || isFetching}
            pagination={{
                current: page,
                pageSize,
                total,
                onChange: (nextPage, nextPageSize) => {
                    setPage(nextPage);
                    setPageSize(nextPageSize);
                },
            }}
        />
    );
};
