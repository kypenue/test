import { Button, Col, Row, Select, Tooltip, Typography } from "antd";

import { TournamentBrackets } from "@/components/TournamentBrackets";
import { FaExpandArrowsAlt } from "react-icons/fa";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import {
    useParams,
    usePathname,
    useRouter,
    useSearchParams,
} from "next/navigation";
import { BRACKETS_TYPES, STAGES_TYPES } from "@/shared/constants/bracketsTypes";
import { useTournamentStepper } from "@/shared/hooks/useTournamentStepper";
import { useGetStageByIdQuery } from "@/services/Stages/stages";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SWISS_ROUND_STATUSES } from "@/shared/types/models/Stages";
import { EliminationGroups } from "@/components/DEGroups";
import { createQueryString } from "@/shared/lib/createQueryString";
import { WildcardGroups } from "@/components/WildcardGroups";
import { stagesKeyMapper } from "@/components/TournamentsItem/ActiveItem";
import { Steps } from "./Steps";
import { Navigation } from "./Navigation";
import { SwissStage } from "@/components/TournamentSeries/SwissStage";
import { useToken } from "@/shared/hooks/useToken";
import { AuthRequiredPrompt } from "@/components/AuthRequiredPrompt";
import {
    rememberRequestedTab,
    restorePendingTab,
} from "@/shared/lib/pendingTab";

export const TournamentSeries = () => {
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();

    const { tournamentId } = useParams<{ tournamentId: string }>();
    // Выбранный раунд храним в URL: после перехода в матч и нажатия
    // «Назад» турнирная сетка должна открыться на том же раунде, а не
    // на последнем активном. В URL пишем читаемый номер раунда (round=2),
    // но старые ссылки с UUID раунда продолжаем понимать.
    const [currentRound, setCurrentRound] = useState<string>(
        searchParams.get("round") ?? "",
    );

    const [activeTab, setActiveTab] = useState("rounds");

    const { currentData } = useGetTournamentByIdQuery({ id: tournamentId });
    const { isTokenAvailable } = useToken();
    const { currentStep, currentBracketType, onStepChange } =
        useTournamentStepper();

    // Без авторизации сетку не показываем, поэтому и стадию не запрашиваем.
    const currentStageId = isTokenAvailable
        ? (currentData?.stages[currentStep]?.id ?? "")
        : "";

    const { currentData: currentStage } = useGetStageByIdQuery(
        {
            tournamentId: +tournamentId,
            stageId: currentStageId,
        },
        {
            skip: !currentStageId,
            refetchOnMountOrArgChange: true,
            pollingInterval: 10000,
            refetchOnFocus: true,
            refetchOnReconnect: true,
        },
    );

    const fullscreenClick = () => {
        const element = document.getElementById("bracket");
        if (element) {
            element.requestFullscreen();
        }
    };

    const stageRounds = useMemo(() => {
        if (!currentStage) {
            return [];
        }
        return (
            currentStage[stagesKeyMapper[currentStage.stage_type]]?.rounds ?? []
        );
    }, [currentStage]);

    const rounds = useMemo(
        () =>
            stageRounds.map((item) => ({
                label: `Раунд ${item.round_number}`,
                value: item.id,
                disabled:
                    item.status === SWISS_ROUND_STATUSES["ROUND_NOT_STARTED"],
            })),
        [stageRounds],
    );

    /** UUID раунда по значению из URL: поддерживаем и номер, и старый UUID. */
    const resolveRoundParam = useCallback(
        (value: string) => {
            if (!value) {
                return "";
            }
            const byId = stageRounds.find((item) => item.id === value);
            if (byId) {
                return byId.id;
            }
            const byNumber = stageRounds.find(
                (item) => String(item.round_number) === value,
            );
            return byNumber?.id ?? "";
        },
        [stageRounds],
    );

    const resolvedUrlRound = useMemo(
        () => resolveRoundParam(searchParams.get("round") ?? ""),
        [resolveRoundParam, searchParams],
    );

    // В запросы и дочерние компоненты всегда отдаём UUID раунда, даже если
    // в адресной строке сейчас читаемый номер (round=2).
    const effectiveRoundId = useMemo(() => {
        if (!rounds.length) {
            return "";
        }
        if (rounds.some((round) => round.value === currentRound)) {
            return currentRound;
        }
        return resolvedUrlRound;
    }, [rounds, currentRound, resolvedUrlRound]);

    // Раунд по умолчанию: активный, иначе последний.
    const defaultRound = useMemo(() => {
        if (!stageRounds.length) {
            return "";
        }
        const isAutoElimination =
            currentStage?.round_switch_mode === "AUTO" &&
            (
                [
                    BRACKETS_TYPES.SINGLE_ELIMINATION,
                    BRACKETS_TYPES.DOUBLE_ELIMINATION,
                ] as string[]
            ).includes(currentStage?.stage_type as string);
        if (isAutoElimination) {
            // В автоматическом режиме одновременно могут идти несколько
            // раундов — открываем самый поздний из уже идущих.
            const startedRounds = stageRounds.filter(
                (item) =>
                    item.status === SWISS_ROUND_STATUSES.ROUND_STARTED,
            );
            if (startedRounds.length) {
                return startedRounds[startedRounds.length - 1].id;
            }
        }
        const activeRound = stageRounds.find((item) =>
            (
                [
                    SWISS_ROUND_STATUSES.WAITING_FOR_DRAW,
                    SWISS_ROUND_STATUSES.DRAW_STARTED,
                    SWISS_ROUND_STATUSES.WAITING_FOR_START,
                    SWISS_ROUND_STATUSES.ROUND_STARTED,
                ] as string[]
            ).includes(item.status),
        );
        return activeRound?.id ?? stageRounds[stageRounds.length - 1].id;
    }, [stageRounds, currentStage]);

    const handleRoundChange = (value: string) => {
        setCurrentRound(value);
        const selectedRound = stageRounds.find((item) => item.id === value);
        const urlValue = selectedRound
            ? String(selectedRound.round_number)
            : value;
        const qs = createQueryString("round", urlValue, searchParams);
        // replace, а не push: выбор раунда не должен добавлять запись в
        // историю, иначе «Назад» из матча вернёт не туда.
        router.replace(pathname + "?" + qs);
    };

    // Держим состояние в соответствии с адресной строкой: браузерные
    // «Назад/Вперёд» возвращают тот раунд, который был открыт. Если в URL
    // номер раунда или старый UUID — приводим состояние к UUID раунда,
    // а старую UUID-ссылку аккуратно заменяем на короткую round=N.
    useEffect(() => {
        if (!rounds.length) {
            return;
        }
        if (resolvedUrlRound) {
            if (currentRound !== resolvedUrlRound) {
                setCurrentRound(resolvedUrlRound);
            }
            const roundFromUrl = searchParams.get("round") ?? "";
            const roundObj = stageRounds.find(
                (item) => item.id === resolvedUrlRound,
            );
            if (
                roundObj &&
                roundFromUrl !== String(roundObj.round_number)
            ) {
                const qs = createQueryString(
                    "round",
                    String(roundObj.round_number),
                    searchParams,
                );
                router.replace(pathname + "?" + qs);
            }
            return;
        }
        // Если в URL устаревший/чужой раунд (например, после смены этапа) —
        // подставляем активный. Валидный выбор пользователя не трогаем.
        if (rounds.some((round) => round.value === currentRound)) {
            return;
        }
        if (defaultRound) {
            handleRoundChange(defaultRound);
        }
    }, [
        rounds,
        currentRound,
        defaultRound,
        resolvedUrlRound,
        stageRounds,
        searchParams,
        router,
        pathname,
    ]);

    // Подвкладка турнирной сетки: новый короткий параметр sub, но старые
    // ссылки с tab=bracket/rounds/rating тоже продолжаем понимать.
    const innerTabFromUrl = useMemo(() => {
        const sub = searchParams.get("sub");
        if (sub) {
            return sub;
        }
        const oldTab = searchParams.get("tab");
        return oldTab && ["rounds", "rating", "bracket"].includes(oldTab)
            ? oldTab
            : null;
    }, [searchParams]);

    const handleTabChange = (tab: string) => {
        setActiveTab(tab);
        const qs = createQueryString("sub", tab, searchParams);
        router.replace(pathname + "?" + qs);
    };

    const isEliminationStage = (
        [
            BRACKETS_TYPES.DOUBLE_ELIMINATION,
            BRACKETS_TYPES.SINGLE_ELIMINATION,
        ] as string[]
    ).includes(currentBracketType);

    const isEliminationLoaded =
        currentStage?.de_stage?.rounds || currentStage?.se_stage?.rounds;

    const isSwissStage = currentBracketType === BRACKETS_TYPES["SWISS"];

    const currentStageStatus =
        currentStage?.status ?? currentData?.stages?.[currentStep]?.status;
    const isStageNotStarted =
        currentStageStatus === STAGES_TYPES.STAGE_NOT_STARTED;

    useEffect(() => {
        const stages = currentData?.stages;
        if (stages) {
            const stageIndex =
                stages.findLastIndex(
                    (stage) => stage.status === "STAGE_ENDED",
                ) + 1;
            const currentStage =
                stageIndex < stages.length ? stageIndex : stageIndex - 1;
            onStepChange({
                current: currentStage,
                bracketType: stages[currentStage].stage_type,
            });
        }
    }, [currentData]);

    // Возврат на вкладку «Турнирная сетка» после авторизации.
    useEffect(() => {
        if (isTokenAvailable) {
            restorePendingTab();
        }
    }, [isTokenAvailable]);

    useEffect(() => {
        if (innerTabFromUrl) {
            setActiveTab(innerTabFromUrl);
        } else {
            const qs = createQueryString("sub", "rounds", searchParams);
            router.replace(pathname + "?" + qs);
        }
    }, [innerTabFromUrl]);

    useEffect(() => {
        // Не даём неизвестному значению tab из URL (опечатка, старая ссылка)
        // оставить пользователя на пустой странице.
        if (!currentBracketType) {
            return;
        }

        const allowedTabs = isSwissStage
            ? ["rounds", "rating"]
            : isEliminationStage
              ? isStageNotStarted
                  ? ["rounds"]
                  : ["rounds", "bracket"]
              : ["rounds"];

        if (!allowedTabs.includes(activeTab)) {
            setActiveTab("rounds");
            const qs = createQueryString("sub", "rounds", searchParams);
            router.replace(pathname + "?" + qs);
        }
    }, [
        activeTab,
        currentBracketType,
        isEliminationStage,
        isSwissStage,
        isStageNotStarted,
    ]);

    if (!currentData) {
        return null;
    }

    if (!isTokenAvailable) {
        return (
            <AuthRequiredPrompt
                text="Для просмотра турнирной сетки необходимо"
                onLinkClick={() => rememberRequestedTab("brackets")}
            />
        );
    }

    return (
        <>
            <Steps
                onChange={onStepChange}
                stages={currentData.stages}
                current={currentStep}
            />
            <Navigation
                currentBracketType={currentBracketType}
                handleTabChange={handleTabChange}
                activeTab={activeTab}
                isEliminationStage={isEliminationStage}
                isStageNotStarted={isStageNotStarted}
                registration_status={currentData.registration_status}
            />
            <Row gutter={[32, 16]}>
                {isSwissStage && (
                    <SwissStage
                        activeTab={activeTab}
                        currentStageId={currentStageId}
                        currentRound={effectiveRoundId}
                        setCurrentRound={handleRoundChange}
                        rounds={rounds}
                    />
                )}
                {currentBracketType === "WILDCARD" && currentStage && (
                    <WildcardGroups
                        tournamentId={tournamentId}
                        stageId={currentStageId}
                        wildcardStageId={currentStage.wildcard_stage?.id ?? ""}
                        roundId={effectiveRoundId}
                    />
                )}
                {isEliminationStage && isEliminationLoaded && (
                    <>
                        {activeTab === "rounds" && (
                            <>
                                <Col xs={24} sm={12} md={6}>
                                    {isEliminationStage && (
                                        <Select
                                            style={{
                                                width: "100%",
                                            }}
                                            value={effectiveRoundId}
                                            onChange={handleRoundChange}
                                            options={rounds}
                                        />
                                    )}
                                </Col>
                                <Col xs={24}>
                                    {currentStage && (
                                        <EliminationGroups
                                            tournamentId={tournamentId}
                                            stageId={currentStageId}
                                            deStageId={
                                                currentStage?.de_stage?.id ?? ""
                                            }
                                            seStageId={
                                                currentStage?.se_stage?.id ?? ""
                                            }
                                            roundId={effectiveRoundId}
                                        />
                                    )}
                                </Col>
                            </>
                        )}
                        {activeTab === "bracket" && !isStageNotStarted && (
                            <Row style={{ width: "100%" }} justify={"center"}>
                                <Col span={24}>
                                    <Typography.Title
                                        level={4}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            gap: 10,
                                            marginBottom: 9,
                                            fontSize: 21,
                                            fontWeight: 600,
                                            textAlign: "center",
                                        }}
                                    >
                                        Турнирная сетка{" "}
                                        <Tooltip title={"Полноэкранный режим"}>
                                            <Button
                                                aria-label={"Полноэкранный режим"}
                                                icon={<FaExpandArrowsAlt />}
                                                type={"default"}
                                                style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    borderColor: "#6122E0",
                                                    borderRadius: 8,
                                                }}
                                                onClick={fullscreenClick}
                                            />
                                        </Tooltip>
                                    </Typography.Title>
                                </Col>
                                <Col span={24}>
                                    <TournamentBrackets
                                        tournamentId={tournamentId}
                                        stageId={currentStageId}
                                        deStageId={
                                            currentStage?.de_stage?.id ?? ""
                                        }
                                        seStageId={
                                            currentStage?.se_stage?.id ?? ""
                                        }
                                    />
                                </Col>
                            </Row>
                        )}
                    </>
                )}
            </Row>
        </>
    );
};
