import { Col, Row, Skeleton } from "antd";
import { useGetRecentSeriesQuery } from "@/services/Series/series";
import { RecentMatchCard } from "@/components/RecentMatches/RecentMatchCard";

const RECENT_MATCHES_LIMIT = 6;

export const RecentMatches = () => {
    const { currentData: series, isLoading } = useGetRecentSeriesQuery({
        limit: RECENT_MATCHES_LIMIT,
    });

    if (!isLoading && (!series || series.length === 0)) {
        return null;
    }

    return (
        <Row gutter={[16, 16]}>
            {isLoading &&
                Array.from({ length: RECENT_MATCHES_LIMIT }).map((_, index) => (
                    <Col key={index} xs={24} sm={12} lg={8}>
                        <Skeleton active paragraph={{ rows: 1 }} />
                    </Col>
                ))}
            {!isLoading &&
                series?.map((item) => (
                    <Col key={item.id} xs={24} sm={12} lg={8}>
                        <RecentMatchCard series={item} />
                    </Col>
                ))}
        </Row>
    );
};
