import s from "./SeriesCard.module.scss";
import { Button, Col, Row, Tooltip, Typography } from "antd";
import { PlayCircleOutlined } from "@ant-design/icons";
import { clsx } from "clsx";
//import { SeriesMock } from "@/components/SeriesCard/mock";
import { CompetitionScore } from "@/components/CompetitionScore";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";
import {
    MatchPlayerModel,
    MatchPlayerResultModel,
    MatchPlayerTeamModel,
} from "@/shared/types/models/Series";
import { CSSProperties, useMemo } from "react";
import _, { isNumber, isString } from "lodash";
import { SeriesCardTeamLeft } from "@/components/SeriesCard/SeriesCardTeam/SeriesCardTeamLeft";
import { SeriesCardTeamRight } from "@/components/SeriesCard/SeriesCardTeam/SeriesCardTeamRight";
import { isAllowedToWriteScore } from "@/shared/lib/isAllowedToWriteScore";
import { useIsFullViewOnSeriesAllowed } from "@/shared/hooks/useIsFullViewOnSeriesAllowed";
import { useRoleInMatch } from "@/shared/hooks/useRoleInSeries";
import Link from "next/link";
import {
    InnerSeries,
    SERIES_STATUSES,
    SERIES_STATUSES_TEXT,
} from "@/shared/types/models/Tournament";
import { STATUS_MAP, STATUS_MAP_EMOJI } from "@/shared/constants/mathes";
import { getSeriesScore } from "@/components/SeriesCard/getSeriesScore";
import { useParams } from "next/navigation";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";

//@ts-nocheck

const VideoButton = ({ link }: { link: string }) => (
    <Button
        className={s.videoButton}
        size={"small"}
        icon={<PlayCircleOutlined />}
        href={link}
        target={"_blank"}
        rel={"noopener noreferrer"}
    >
        Видео
    </Button>
);

export interface SeriesCardProps {
    type: "series" | "match";
    disabled?: boolean;
    live?: boolean;
    href?: string;
    homeTeam: MatchPlayerTeamModel | null;
    guestTeam: MatchPlayerTeamModel | null | undefined;
    homePlayerAccount: MatchPlayerModel | undefined;
    guestPlayerAccount: MatchPlayerModel | undefined;
    homePlayerMatchResult?: number | MatchPlayerResultModel;
    guestPlayerMatchResult?: number | MatchPlayerResultModel;
    status?: number | keyof typeof SERIES_STATUSES;
    isScoreEditable?: boolean;
    onChange?: (
        homeScore: number | undefined,
        guestScore: number | undefined,
    ) => void;
    index?: number;
    matches?: InnerSeries["matches"] | null;
    isSmall?: boolean;
    tournamentId?: string;
    styles?: CSSProperties;
    showInitials?: boolean;
    /** Кнопки «Видео» под карточкой (страница серии). */
    videoFooter?: boolean;
    /** Кнопка «Видео» по центру под счётом (форма внесения результата). */
    videoUnderScore?: boolean;
    /** Блоки игроков ближе к счёту (большие карточки серии/матча). */
    shiftPlayers?: boolean;
}

export const SeriesCard = ({
    disabled,
    type,
    live,
    href,
    isScoreEditable,
    onChange,
    homeTeam,
    guestTeam,
    homePlayerMatchResult,
    guestPlayerMatchResult,
    homePlayerAccount,
    guestPlayerAccount,
    status,
    index,
    matches,
    isSmall,
    tournamentId: tournamentIdProp,
    styles,
    showInitials = false,
    videoFooter = false,
    videoUnderScore = false,
    shiftPlayers = false,
}: SeriesCardProps) => {
    const { tournamentId } = useParams<{ tournamentId: string }>();
    const { xs, sm, md } = useBreakpoint();
    const isMobile = isSmall || ((xs || sm) && !md);

    const tournamentIdentifier = tournamentId || tournamentIdProp || "";

    const { data: tournamentData, isLoading: isLoadingTournament } =
        useGetTournamentByIdQuery({
            id: tournamentIdentifier,
        });

    const isFullView = useIsFullViewOnSeriesAllowed(
        homePlayerAccount,
        guestPlayerAccount,
    );

    const {
        isHomePlayer,
        isGuestPlayer,
        isAdmin,
        isTournamentOrganizer,
        isTournamentModerator,
    } = useRoleInMatch({
        // Сравниваем именно пользователей, а не id игровых аккаунтов.
        homePlayerId: homePlayerAccount?.user?.id ?? 0,
        guestPlayerId: guestPlayerAccount?.user?.id,
    });

    const isPlayer = isHomePlayer || isGuestPlayer;

    const getScore = useMemo(() => {
        return getSeriesScore(
            homePlayerMatchResult,
            guestPlayerMatchResult,
            isNumber(status) ? status : undefined,
            matches,
        );
    }, [homePlayerMatchResult, guestPlayerMatchResult, status, matches]);

    const match = `игра ${isNumber(index) ? `#${index + 1}` : ""}`;

    const homeVideoLink = _.isObject(homePlayerMatchResult)
        ? homePlayerMatchResult?.video_link
        : "";
    const guestVideoLink = _.isObject(guestPlayerMatchResult)
        ? guestPlayerMatchResult?.video_link
        : "";

    const isSingleMatch = Array.isArray(matches) && matches.length === 1;

    const isStatusShown = status || isSingleMatch;

    // Кнопка «Видео» внутри блока игрока показывается, только когда она не
    // вынесена под карточку. Резервируем под неё место, если видео есть
    // хотя бы у одного игрока пары, — чтобы ники стояли на одном уровне.
    const reserveVideoSpace =
        !videoFooter &&
        !videoUnderScore &&
        Boolean(homeVideoLink || guestVideoLink);

    // console.log(
    //     isAllowedToWriteScore(isNumber(status) ? status : 8) && isFullView,
    //     tournamentData && tournamentData.lifecycle_status < 5,
    //     isAdmin,
    //     !!isTournamentOrganizer,
    //     !!isTournamentModerator,
    // );

    return (
        <div className={s.cardShell}>
            <div
                className={clsx(s.card, { [s.disabled]: disabled })}
                style={styles}
                data-card
            >
            <Row className={s.heading} justify={"space-between"}>
                <Col>
                    <Typography.Text className={s.matchLabel}>
                        {type === "series" ? (
                            "серия"
                        ) : href ? (
                            <Link href={href}>{match}</Link>
                        ) : (
                            match
                        )}
                    </Typography.Text>
                </Col>
                <Col>
                    <Row justify={"center"} gutter={[8, 8]}>
                        {live && (
                            <Col className={s.liveIconWrapper}>
                                <div className={s.circle} />
                            </Col>
                        )}
                        {isStatusShown && (
                            <Col>
                                {status &&
                                    isNumber(status) &&
                                    STATUS_MAP[status]}
                                {status &&
                                    isString(status) &&
                                    SERIES_STATUSES_TEXT[status]}
                                {!status && isSingleMatch && (
                                    <Tooltip
                                        title={STATUS_MAP[matches[0].status]}
                                    >
                                        {STATUS_MAP_EMOJI[matches[0].status]}
                                    </Tooltip>
                                )}
                            </Col>
                        )}
                    </Row>
                </Col>
            </Row>
            <div className={s.matchRow}>
                <div className={s.teamSide}>
                    {homePlayerAccount && (
                        <SeriesCardTeamLeft
                            team={homeTeam}
                            isMobile={isMobile}
                            playerAccount={homePlayerAccount}
                            isFullView={isFullView}
                            videoLink={
                                videoFooter || videoUnderScore
                                    ? undefined
                                    : homeVideoLink
                            }
                            shiftTowardsScore={shiftPlayers}
                            reserveVideoSpace={reserveVideoSpace}
                            showInitials={showInitials}
                        />
                    )}
                </div>
                <div className={s.scoreSide}>
                    <div className={s.scoreColumn}>
                        <CompetitionScore
                            compact={isMobile}
                            defaultGuestScore={getScore ? getScore[1] : undefined}
                            defaultHomeScore={getScore ? getScore[0] : undefined}
                            href={href}
                            isDisabled={!isScoreEditable}
                            isAllowedToWriteScore={
                                (isPlayer &&
                                    isAllowedToWriteScore(
                                        isNumber(status) ? status : 8,
                                    ) &&
                                    tournamentData &&
                                    tournamentData.lifecycle_status < 5) ||
                                isAdmin ||
                                !!isTournamentOrganizer ||
                                !!isTournamentModerator
                            }
                            status={isNumber(status) ? status : undefined}
                            reserveActionsSpace={shiftPlayers}
                            onChange={onChange}
                        />
                        {videoUnderScore && (homeVideoLink || guestVideoLink) && (
                            <div className={s.videoUnderScore}>
                                {homeVideoLink && (
                                    <VideoButton link={homeVideoLink} />
                                )}
                                {guestVideoLink && (
                                    <VideoButton link={guestVideoLink} />
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div className={clsx(s.teamSide, s.teamSideRight)}>
                    {guestPlayerAccount && (
                        <SeriesCardTeamLeft
                            team={guestTeam}
                            isMobile={isMobile}
                            playerAccount={guestPlayerAccount}
                            isFullView={isFullView}
                            align={"right"}
                            videoLink={
                                videoFooter || videoUnderScore
                                    ? undefined
                                    : guestVideoLink
                            }
                            shiftTowardsScore={shiftPlayers}
                            reserveVideoSpace={reserveVideoSpace}
                            showInitials={showInitials}
                        />
                    )}
                </div>
            </div>
            </div>
            {videoFooter && (homeVideoLink || guestVideoLink) && (
                <div className={s.videoFooter}>
                    {homeVideoLink && <VideoButton link={homeVideoLink} />}
                    {guestVideoLink && <VideoButton link={guestVideoLink} />}
                </div>
            )}
        </div>
    );
};
