import { useEffect, useState } from "react";
import { Table } from "antd";
import { useGetLeaderboardQuery } from "@/services/Rating";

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
        dataIndex: "login",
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

    const { data, isLoading, isFetching } = useGetLeaderboardQuery(
        {
            game_id: gameId,
            page,
            per_page: pageSize,
        },
        { keepPreviousData: true },
    );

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
