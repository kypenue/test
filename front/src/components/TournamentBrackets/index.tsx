import { Button, Skeleton, Typography } from "antd";
import { FullscreenExitOutlined } from "@ant-design/icons";
import {
    DoubleEliminationBracket,
    MatchType,
    SingleEliminationBracket,
    SVGViewer,
} from "@g-loot/react-tournament-brackets/dist/esm";
import Match from "@/components/Match";
import GlootTheme from "@/components/Match/theme";
import { useGetBracketQuery } from "@/services/Tournament/tournament";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { memo, useCallback, useEffect, useMemo } from "react";
import _ from "lodash";
import { useWindowSize } from "usehooks-ts";
import { isMobile } from "react-device-detect";
import { DOUBLE_ELIMINATION_OPTIONS } from "@/components/TournamentBrackets/utils";
import { useElementSize } from "@custom-react-hooks/use-element-size";
import { MatchesModel } from "@/shared/types/models/Tournament";
import s from "./TournamentBrackets.module.scss";

export interface TournamentBracketsProps {
    tournamentId: string;
    stageId: string;
    deStageId?: string;
    seStageId?: string;
}

export const TournamentBrackets = memo(
    ({
        tournamentId,
        stageId,
        deStageId,
        seStageId,
    }: TournamentBracketsProps) => {
        //const { tournamentId } = useParams<{ tournamentId: string }>();
        const { data, isLoading } = useGetBracketQuery(
            {
                tournamentId,
                stageId,
                deStageId,
                seStageId,
            },
            {
                // Сетка обновляется у всех зрителей без перезагрузки:
                // опрос раз в 10 секунд + обновление при возврате на вкладку.
                pollingInterval: 10000,
                refetchOnFocus: true,
                refetchOnReconnect: true,
            },
        );
        const router = useRouter();
        const searchParams = useSearchParams();
        const [setRef, { width: widthElement }] = useElementSize();
        const { width, height } = useWindowSize();
        const finalWidth = Math.max(widthElement, 500);
        const finalHeight = isMobile ? height : 50000;

        useEffect(() => {
            if (window.location.hash && !isLoading) {
                const element = document.getElementById(
                    decodeURI(window.location.hash.substring(1)),
                );
                if (element) {
                    element.scrollIntoView({
                        block: "center",
                    });
                }
            }
        }, [isLoading]);

        const isEmpty =
            !data ||
            (Array.isArray(data) && data.length === 0) ||
            (deStageId &&
                typeof data === "object" &&
                !Array.isArray(data) &&
                (!data?.upper?.length || !data?.lower?.length)) ||
            (seStageId && !Array.isArray(data));

        const memoizedData = useMemo(() => {
            if (data) {
                return _.cloneDeep(data) as MatchesModel & MatchType[];
            }
        }, [data]);

        const handleMatchClick = ({ match }: { match: MatchType }) => {
            const seriesNumber = (match as MatchType & {
                series_number?: number | null;
            }).series_number;
            if (match?.series_id && match?.participants.length) {
                // Сохраняем контекст вкладки/раунда, чтобы «Назад» со
                // страницы серии вернул обратно в турнирную сетку.
                const query = searchParams.toString();
                router.push(
                    `/tournaments/${tournamentId}/series/${
                        seriesNumber ?? match.series_id
                    }${query ? `?${query}` : ""}`,
                );
            }
        };

        const handleExitFullscreen = useCallback(() => {
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => undefined);
            }
        }, []);

        const BracketComponent = deStageId
            ? DoubleEliminationBracket
            : SingleEliminationBracket;

        return (
            <div>
                {isLoading && <Skeleton active />}
                {isEmpty && !isLoading ? (
                    <div style={{ textAlign: "center", margin: "40px" }}>
                        <Typography.Paragraph>
                            Данные по турнирной сетке сейчас недоступны
                        </Typography.Paragraph>
                    </div>
                ) : (
                    memoizedData && (
                        <div className={s.bracketFrame}>
                            <div
                                ref={setRef}
                                id="bracket"
                                className={s.bracketHost}
                            >
                                <BracketComponent
                                    matches={memoizedData}
                                    matchComponent={Match}
                                    theme={GlootTheme}
                                    options={DOUBLE_ELIMINATION_OPTIONS}
                                    onMatchClick={handleMatchClick}
                                    svgWrapper={({ children, ...props }) => (
                                        <SVGViewer
                                            background={"#1C173A"}
                                            SVGBackground={"#1C173A"}
                                            width={isMobile ? width : finalWidth}
                                            height={finalHeight}
                                            scaleFactorMin={-100}
                                            detectWheel={!!isMobile}
                                            detectPinchGesture={true}
                                            miniatureProps={{ position: "none" }}
                                            {...props}
                                        >
                                            {children}
                                        </SVGViewer>
                                    )}
                                />
                                <Button
                                    className={s.exitFullscreenButton}
                                    icon={<FullscreenExitOutlined />}
                                    type={"default"}
                                    onClick={handleExitFullscreen}
                                >
                                    Выйти
                                </Button>
                            </div>
                        </div>
                    )
                )}
            </div>
        );
    },
);

TournamentBrackets.displayName = "TournamentBrackets";
