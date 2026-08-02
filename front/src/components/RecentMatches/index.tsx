import { Col, Row, Skeleton } from "antd";
import { useGetRecentSeriesQuery } from "@/services/Series/series";
import { RecentMatchCard } from "@/components/RecentMatches/RecentMatchCard";

export const RecentMatches = () => {
    const { currentData: series, isLoading } = useGetRecentSeriesQuery({
        limit: 5,
    });

    if (!isLoading && (!series || series.length === 0)) {
        return null;
    }

    return (
        <Row gutter={[16, 16]}>
            {isLoading &&
                Array.from({ length: 5 }).map((_, index) => (
                    <Col key={index} xs={24} sm={12} md={8} lg={24 / 5}>
                        <Skeleton active paragraph={{ rows: 1 }} />
                    </Col>
                ))}
            {!isLoading &&
                series?.map((item) => (
                    <Col key={item.id} xs={24} sm={12} md={8} lg={24 / 5}>
                        <RecentMatchCard series={item} />
                    </Col>
                ))}
        </Row>
    );
};
