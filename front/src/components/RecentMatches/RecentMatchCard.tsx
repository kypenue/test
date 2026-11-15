import Link from "next/link";
import { useMemo } from "react";
import { RecentSeriesModel } from "@/shared/types/models/Series";
import { getSeriesScore } from "@/components/SeriesCard/getSeriesScore";
import { TeamLogo } from "@/components/TournamentPlaying/TeamLogo";
import s from "./RecentMatchCard.module.scss";

export interface RecentMatchCardProps {
    series: RecentSeriesModel;
}

const LOGO_SIZE = 24;

export const RecentMatchCard = ({ series }: RecentMatchCardProps) => {
    const score = useMemo(
        () =>
            getSeriesScore(
                series.gamer1_score ?? undefined,
                series.gamer2_score ?? undefined,
                undefined,
                series.matches,
            ),
        [series.gamer1_score, series.gamer2_score, series.matches],
    );

    return (
        <Link
            href={`/tournaments/${series.tournament_id}/series/${series.number ?? series.id}`}
            className={s.card}
        >
            <span className={s.tournamentName}>{series.tournament_name}</span>
            <div className={s.body}>
                <div className={`${s.player} ${s.playerLeft}`}>
                    {series.team1 && (
                        <TeamLogo
                            size={LOGO_SIZE}
                            team={series.team1}
                            className={s.teamLogo}
                        />
                    )}
                    <span className={s.login}>
                        {series.gamer1?.login ?? "—"}
                    </span>
                </div>
                <div className={s.score}>
                    <span>{Array.isArray(score) ? score[0] : "—"}</span>
                    <span>:</span>
                    <span>{Array.isArray(score) ? score[1] : "—"}</span>
                </div>
                <div className={`${s.player} ${s.playerRight}`}>
                    {series.team2 && (
                        <TeamLogo
                            size={LOGO_SIZE}
                            team={series.team2}
                            className={s.teamLogo}
                        />
                    )}
                    <span className={s.login}>
                        {series.gamer2?.login ?? "—"}
                    </span>
                </div>
            </div>
        </Link>
    );
};
