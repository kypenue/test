import { useGetTournamentsQuery } from "@/services/Tournament/tournament";
import { TODAY } from "@/shared/lib/dayjs";
import { Col, Empty, Row, Skeleton, Typography } from "antd";
import { TournamentMiniCard } from "@/components/TournamentMiniCard";
import Link from "next/link";
import s from "./style.module.scss";

const FEATURED_TOURNAMENTS_LIMIT = 3;

export const FeaturedTournaments = () => {
    const { currentData: tournaments, isLoading } = useGetTournamentsQuery({
        page: 1,
        per_page: FEATURED_TOURNAMENTS_LIMIT,
        //tournament_end__gte: TODAY,
        lifecycle_status__in: [1, 2, 3, 4, 7, 8],
        show_featured: true,
    });

    const activeTournaments = tournaments?.payload?.slice(
        0,
        FEATURED_TOURNAMENTS_LIMIT,
    );
    const mockedTournaments = activeTournaments ?? [];

    return (
        <>
            {isLoading && (
                <div className={s.wrapper}>
                    <Row gutter={[16, 16]}>
                        <Col xs={24} sm={12} lg={8}>
                            <Skeleton active />
                        </Col>
                        <Col xs={24} sm={12} lg={8}>
                            <Skeleton active />
                        </Col>
                        <Col xs={0} lg={8}>
                            <Skeleton active />
                        </Col>
                    </Row>
                </div>
            )}
            {!isLoading && mockedTournaments.length > 0 && (
                <div className={s.wrapper}>
                    <Row gutter={[16, 16]}>
                        {mockedTournaments.map((item) => (
                            <Col key={item.id} xs={24} sm={12} lg={8}>
                                <TournamentMiniCard tournament={item} />
                            </Col>
                        ))}
                    </Row>
                </div>
            )}
            {!isLoading && activeTournaments?.length === 0 && (
                <div className={s.wrapper}>
                    <Empty
                        imageStyle={{ height: "fit-content" }}
                        image={<Typography.Title>🍃</Typography.Title>}
                        description="В данный момент не проводится ни одного турнира"
                    >
                        Но вы можете стать первым — создайте свой турнир в
                        нашем{" "}
                        <Link href={"/tournaments/create"}>конструкторе</Link>
                    </Empty>
                </div>
            )}
        </>
    );
};
