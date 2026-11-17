"use client";
import { Col, Row } from "antd";
import { useSearchParams } from "next/navigation";
import { SeriesList } from "@/components/SeriesList";
import { TournamentPageHeader } from "@/components/TournamentPageHeader";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import { useGetMatchesByIdQuery } from "@/services/Series/series";
import { ComplaintsSeriesList } from "@/components/Complaints/ComplaintsSeriesList";
import { useRoleInMatch } from "@/shared/hooks/useRoleInSeries";
import { ParticipantsCard } from "@/components/ParticipantsCard";
import { PreviousOpponentMatches } from "@/components/PreviousOpponentMatches";
import { ContentCard } from "@/components/ContentCard";
import s from "./style.module.scss";

export interface SeriesPageProps {
    params: { tournamentId: string; seriesId: string };
}

const SeriesPage = ({ params }: SeriesPageProps) => {
    const searchParams = useSearchParams();
    // Ссылка из сетки приходит с tournament_tab/tab/round, поэтому
    // «Назад» возвращает ровно на тот раунд, откуда открыли серию.
    const tournamentQuery = searchParams.toString();
    const backHref = `/tournaments/${params.tournamentId}${
        tournamentQuery ? `?${tournamentQuery}` : ""
    }`;

    const { currentData } = useGetTournamentByIdQuery({
        id: params?.tournamentId,
    });

    const { currentData: matches } = useGetMatchesByIdQuery({
        tournamentId: params?.tournamentId,
        seriesId: params?.seriesId,
    });

    const {
        isAdmin,
        isHomePlayer,
        isGuestPlayer,
        isTournamentManagementAvailable,
    } = useRoleInMatch({
        homePlayerId: matches?.[0]?.home_player_account?.user?.id,
        guestPlayerId: matches?.[0]?.guest_player_account?.user?.id,
    });

    // Жалобы доступны только участникам серии и тем, кто управляет
    // турниром. Остальным запрос не отправляем: бэкенд ответил бы 403.
    const canSeeComplaints =
        isAdmin ||
        isTournamentManagementAvailable ||
        isHomePlayer ||
        isGuestPlayer;

    return (
        <div className={s.page}>
            <div className={s.pageContent}>
                <Row gutter={[16, 16]}>
                    <Col xs={24} md={16}>
                        <div className={s.leftColumn}>
                            {/* Первая подложка: название турнира, «Назад»,
                                счёт и кнопка «Видео». */}
                            <ContentCard>
                                <div className={s.leftInner}>
                                    <TournamentPageHeader
                                        title={currentData?.name}
                                        backHref={backHref}
                                    />
                                    <SeriesList />
                                </div>
                            </ContentCard>
                        </div>
                    </Col>
                    <Col xs={24} md={8}>
                        <div className={s.rightColumn}>
                            {/* Вторая подложка: участники и история. */}
                            <ContentCard>
                                <Row gutter={[16, 16]}>
                                    <Col span={24}>
                                        <ParticipantsCard params={params} />
                                    </Col>
                                    <Col span={24}>
                                        <PreviousOpponentMatches
                                            params={params}
                                        />
                                    </Col>
                                    {canSeeComplaints && (
                                        <Col span={24}>
                                            <ComplaintsSeriesList
                                                params={params}
                                                isAdmin={isAdmin}
                                            />
                                        </Col>
                                    )}
                                </Row>
                            </ContentCard>
                        </div>
                    </Col>
                    {/* <ContentCard title={"Оцените соперника"}>
                        <RateCompetitor />
                    </ContentCard> */}
                </Row>
            </div>
        </div>
    );
};
export default SeriesPage;
