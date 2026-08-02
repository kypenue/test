import Link from "next/link";
import { useMemo } from "react";
import { RecentSeriesModel } from "@/shared/types/models/Series";
import { getSeriesScore } from "@/components/SeriesCard/getSeriesScore";
import s from "./RecentMatchCard.module.scss";

export interface RecentMatchCardProps {
    series: RecentSeriesModel;
}

export const RecentMatchCard = ({ series }: RecentMatchCardProps) => {
    const score = useMemo(
        () =>
            getSeriesScore(
                series.gamer1_score ?? undefined,
                series.gamer2_score ?? undefined,
                undefined,
                null,
            ),
        [series.gamer1_score, series.gamer2_score],
    );

    return (
        <Link
            href={`/tournaments/${series.tournament_id}/series/${series.id}`}
            className={s.card}
        >
            <span className={s.tournamentName}>{series.tournament_name}</span>
            <div className={s.body}>
                <div className={`${s.player} ${s.playerLeft}`}>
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
                    <span className={s.login}>
                        {series.gamer2?.login ?? "—"}
                    </span>
                </div>
            </div>
        </Link>
    );
};
