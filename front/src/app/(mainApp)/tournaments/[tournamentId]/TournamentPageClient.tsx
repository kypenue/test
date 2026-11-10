"use client";

import { Col, Layout, Row } from "antd";
import { TournamentHero } from "@/components/TournamentHero";
import { TournamentBody } from "@/components/TournamentBody";
import { TournamentShortInfo } from "@/components/TournamentShortInfo";
import { NotFoundView } from "@/components/NotFoundView";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import s from "./style.module.scss";

type TournamentPageClientProps = {
    tournamentId: string;
};

export const TournamentPageClient = ({
    tournamentId,
}: TournamentPageClientProps) => {
    // Страховка для клиентских переходов: если серверная проверка не смогла
    // подтвердить отсутствие турнира, RTK Query всё равно получит 404 и
    // покажет ту же страницу, что и серверный notFound().
    const { error } = useGetTournamentByIdQuery({ id: tournamentId });

    if (error && "status" in error && error.status === 404) {
        return <NotFoundView />;
    }

    return (
        <Layout.Content>
            <TournamentHero tournamentId={tournamentId} />
            <Layout.Content className={s.body}>
                <Row
                    style={{ width: "100%" }}
                    justify="center"
                    gutter={[0, 16]}
                >
                    <Col span={24}>
                        <TournamentShortInfo tournamentId={tournamentId} />
                    </Col>
                    <Col span={24}>
                        <TournamentBody />
                    </Col>
                </Row>
            </Layout.Content>
        </Layout.Content>
    );
};
