import { Col, Empty, Pagination, Row, Spin } from "antd";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useParams } from "next/navigation";
import {
    useGetCurrentUserSeriesQuery,
    useGetUserSeriesQuery,
} from "@/services/Tournament/tournament";
import { useState } from "react";
import { SeriesCard } from "@/components/SeriesCard";
import Link from "next/link";

export const ProfileSeries = () => {
    const params = useParams<{ userId: string }>();

    // Для собственного профиля не ждём /users/current: серверный эндпоинт
    // /tournaments/series/my сам знает пользователя по cookie.
    const isCurrentProfile = ["current", "me"].includes(
        String(params?.userId),
    );

    const { currentData: currentUser } = useGetCurrentUserQuery(undefined, {
        skip: isCurrentProfile,
    });

    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(10);

    const paginationData = {
        page: currentPage,
        per_page: pageSize,
        order_by: "updated_at",
    };

    const { currentData: ownSeries, isLoading: isOwnSeriesLoading } =
        useGetCurrentUserSeriesQuery(paginationData, {
            skip: !isCurrentProfile,
        });

    const { currentData: userSeries, isLoading: isUserSeriesLoading } =
        useGetUserSeriesQuery(
            {
                userId: currentUser?.id ?? "",
                ...paginationData,
            },
            { skip: isCurrentProfile || !currentUser?.id },
        );

    const seriesData = isCurrentProfile ? ownSeries : userSeries;
    const isLoading = isCurrentProfile
        ? isOwnSeriesLoading
        : !currentUser?.id || isUserSeriesLoading;

    const onPageChange = (page: number) => {
        setCurrentPage(page);
    };

    const onPageSizeChange = (current: number, size: number) => {
        setPageSize(size);
        setCurrentPage(1);
    };

    if (isLoading && !seriesData) {
        return (
            <Row justify={"center"} style={{ padding: "48px 0" }}>
                <Spin size={"large"} />
            </Row>
        );
    }

    const isEmpty = !seriesData?.payload?.length;

    return (
        <Row>
            <Col span={24}>
                {isEmpty ? (
                    <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="Пользователь не принимал участие в турнирах"
                    />
                ) : (
                    <Row gutter={[16, 16]}>
                        {seriesData?.payload?.map((data) => (
                            <Col xs={24} key={data.id}>
                                <Link
                                    href={`/tournaments/${data?.tournament_id}/series/${data?.number ?? data?.id}`}
                                >
                                    <SeriesCard
                                        href={`/tournaments/${data?.tournament_id}/series/${data?.number ?? data?.id}`}
                                        homePlayerAccount={data.gamer1}
                                        tournamentId={data?.tournament_id}
                                        guestPlayerAccount={data.gamer2}
                                        homeTeam={null}
                                        guestTeam={null}
                                        homePlayerMatchResult={
                                            data.gamer1_score
                                        }
                                        guestPlayerMatchResult={
                                            data.gamer2_score
                                        }
                                        matches={data.matches}
                                        type={"series"}
                                    />
                                </Link>
                            </Col>
                        ))}
                    </Row>
                )}
            </Col>
            {!isEmpty && !!seriesData?.total_count && (
                <Col span={24}>
                    <Pagination
                        current={currentPage}
                        pageSize={pageSize}
                        total={seriesData.total_count}
                        onChange={onPageChange}
                        showSizeChanger={true}
                        onShowSizeChange={onPageSizeChange}
                        align={"center"}
                        style={{ marginTop: 16, textAlign: "center" }}
                    />
                </Col>
            )}
        </Row>
    );
};
