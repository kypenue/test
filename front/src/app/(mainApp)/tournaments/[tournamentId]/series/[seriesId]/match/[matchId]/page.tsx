"use client";
import { useEffect, useState } from "react";
import {
    App,
    Button,
    Col,
    Empty,
    Form,
    Input,
    notification,
    Row,
    Spin,
    Typography,
} from "antd";
import { ContentCard } from "@/components/ContentCard";
import { TournamentPageHeader } from "@/components/TournamentPageHeader";
import { SeriesCard } from "@/components/SeriesCard";
import { Controller, useForm } from "react-hook-form";
import { getFormStatus } from "@/shared/lib/getFormStatus";
import { yupResolver } from "@hookform/resolvers/yup";
import { MatchSchema, matchSchema } from "@/shared/validation/matchSchema";
import {
    useGetMatchByIdQuery,
    useSetMatchResultMutation,
} from "@/services/Series/series";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import { isAllowedToWriteScore } from "@/shared/lib/isAllowedToWriteScore";
import { useRoleInMatch } from "@/shared/hooks/useRoleInSeries";
import { ComplaintsForm } from "@/components/Complaints/ComplaintsForm";
import { ComplaintsMatchList } from "@/components/Complaints/ComplaintsMatchList";
import { useGetComplaintsByMatchQuery } from "@/services/Complaints/complaints";
import { AuthRequiredPrompt } from "@/components/AuthRequiredPrompt";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { useSearchParams } from "next/navigation";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";
import s from "./style.module.scss";

export interface MatchPageProps {
    params: { tournamentId: string; seriesId: string; matchId: string };
}

const MatchPage = ({ params }: MatchPageProps) => {
    const { message } = App.useApp();
    const { md } = useBreakpoint();
    const isCompact = !md;
    const searchParams = useSearchParams();
    const matchQuery = searchParams.toString();
    const seriesBackHref = `/tournaments/${params.tournamentId}/series/${
        params.seriesId
    }${matchQuery ? `?${matchQuery}` : ""}`;
    const [api, contextHolder] = notification.useNotification();
    const { currentData: tournament } = useGetTournamentByIdQuery({
        id: params.tournamentId,
    });
    const form = useForm({
        resolver: yupResolver(matchSchema),
        mode: "onBlur",
        reValidateMode: "onChange",
    });
    const { control, handleSubmit } = form;

    const [setScore, { isLoading }] = useSetMatchResultMutation();

    // Если запрос завис (например, пропала сеть), показываем подсказку,
    // а не бесконечный скелетон.
    const [isLoadingSlow, setIsLoadingSlow] = useState(false);

    const {
        currentData: match,
        isLoading: isLoadingMatch,
        error: matchError,
    } = useGetMatchByIdQuery({ ...params });

    const { isGuestPlayer, isHomePlayer, isTournamentManagementAvailable } =
        useRoleInMatch({
            homePlayerId: match?.home_player_account?.user?.id,
            guestPlayerId: match?.guest_player_account?.user?.id,
        });

    const isPlayer = isHomePlayer || isGuestPlayer;
    // Вносить результат может создатель/организатор/модератор турнира
    // (и системный администратор с полными правами), а игрок — только
    // пока матч не завершён.
    const canManageScore = isTournamentManagementAvailable;
    const canWriteScore =
        !!match &&
        (canManageScore || (isPlayer && isAllowedToWriteScore(match.status)));

    // Панель жалоб нужна, только если жалобы реально есть, либо игроку —
    // чтобы он мог подать жалобу. Иначе не держим пустую колонку и
    // центрируем карточку матча.
    const canSeeComplaints = isPlayer || canManageScore;
    const { currentData: matchComplaints } = useGetComplaintsByMatchQuery(
        { ...params },
        { skip: !canSeeComplaints },
    );
    const hasComplaints = !!matchComplaints?.some(
        (complaint) => complaint.status !== 4,
    );
    const showComplaintsPanel =
        canSeeComplaints && (hasComplaints || isPlayer);

    const openNotification = () => {
        api.open({
            message: "Обратите внимание",
            description:
                "Игра автоматически подтверждается спустя 1 час после внесения результатов одним из игроков.",
            duration: 0,
        });
    };

    const onSubmit = (data: MatchSchema) => {
        const { video_link, score } = data;
        const scoreObj = { home_score: score[0]!, guest_score: score[1]! };
        //
        // if (!isTournamentManagementAvailable) {
        //     if (!video_link) {
        //         return form.setError("video_link", {
        //             message: "Введите ссылку на видео",
        //             type: "required",
        //         });
        //     }
        // }

        setScore({
            ...params,
            ...scoreObj,
            video_link: video_link ?? null,
        }).then((res) => {
            if ("data" in res) {
                message.success("Счет сохранен");
            }
            if ("error" in res && res.error) {
                getErrorMessage(res.error, message);
            }
        });
    };

    useEffect(() => {
        if (!isLoadingMatch && canWriteScore) {
            openNotification();
        }
    }, [isLoadingMatch, canWriteScore]);

    useEffect(() => {
        if (!isLoadingMatch) {
            setIsLoadingSlow(false);
            return;
        }
        const timer = window.setTimeout(() => setIsLoadingSlow(true), 8000);
        return () => window.clearTimeout(timer);
    }, [isLoadingMatch]);

    const handleScoreChange = (
        homeScore: number | undefined,
        guestScore: number | undefined,
    ) => form.setValue("score", [homeScore, guestScore], { shouldDirty: true });

    const backButton = (
        <Button
            className={s.cornerBack}
            size={"large"}
            icon={<ArrowLeftOutlined />}
            href={seriesBackHref}
            aria-label="Назад"
            title="Назад"
        >
            {!isCompact && "Назад"}
        </Button>
    );

    const pageHeader = (
        <Col span={24}>
            <TournamentPageHeader
                title={tournament?.name}
                showBackButton={false}
            />
        </Col>
    );

    if (isLoadingMatch) {
        return (
            <div className={s.page}>
                {backButton}
                <div className={s.pageContent}>
                    <Row gutter={[16, 16]} justify={"center"}>
                        {pageHeader}
                        <Col xs={24} md={16} style={{ width: "100%" }}>
                            <ContentCard title={"Внесите результаты игры"}>
                                <div className={s.loading}>
                                    <Spin
                                        size={"large"}
                                        tip={"Загружаем данные игры…"}
                                    >
                                        <div className={s.loadingPlaceholder} />
                                    </Spin>
                                    {isLoadingSlow && (
                                        <Typography.Paragraph
                                            type={"secondary"}
                                            style={{
                                                textAlign: "center",
                                                marginTop: 16,
                                            }}
                                        >
                                            Загрузка занимает дольше обычного.
                                            Проверьте соединение и обновите
                                            страницу.
                                        </Typography.Paragraph>
                                    )}
                                </div>
                            </ContentCard>
                        </Col>
                    </Row>
                </div>
            </div>
        );
    }

    if (!match) {
        const isUnauthorized =
            (matchError as { status?: number } | undefined)?.status === 401;

        return (
            <div className={s.page}>
                {backButton}
                <div className={s.pageContent}>
                    <Row gutter={[16, 16]}>
                        {pageHeader}
                        <Col span={24}>
                            <ContentCard title={"Результат игры"}>
                                {isUnauthorized ? (
                                    <AuthRequiredPrompt
                                        text={
                                            "Чтобы посмотреть результаты игры, необходимо"
                                        }
                                    />
                                ) : (
                                    <Empty description={"Игра не найдена"} />
                                )}
                            </ContentCard>
                        </Col>
                        {contextHolder}
                    </Row>
                </div>
            </div>
        );
    }

    return (
        <div className={s.page}>
            {backButton}
            <div className={s.pageContent}>
                <Row gutter={[16, 16]}>
                    {pageHeader}
                    <Col
                        xs={24}
                        md={showComplaintsPanel ? 16 : 24}
                        style={
                            showComplaintsPanel
                                ? undefined
                                : {
                                      width: "100%",
                                      maxWidth: 800,
                                      margin: "0 auto",
                                  }
                        }
                    >
                        <form onSubmit={handleSubmit(onSubmit, console.log)}>
                            <ContentCard
                                title={
                                    canWriteScore
                                        ? "Внесите результаты игры"
                                        : "Результат игры"
                                }
                            >
                                <Row gutter={[32, 32]} justify={"center"}>
                                    <Col span={24}>
                                        <SeriesCard
                                            type={"match"}
                                            disabled={false}
                                            isScoreEditable={canWriteScore}
                                            videoUnderScore={canWriteScore}
                                            status={match.status}
                                            homePlayerAccount={
                                                match.home_player_account
                                            }
                                            guestPlayerAccount={
                                                match.guest_player_account
                                            }
                                            homeTeam={match.home_player_team}
                                            guestTeam={match.guest_player_team}
                                            homePlayerMatchResult={
                                                match.home_player_match_result
                                            }
                                            guestPlayerMatchResult={
                                                match.guest_player_match_result
                                            }
                                            onChange={handleScoreChange}
                                        />
                                    </Col>
                                    <Col
                                        span={24}
                                        style={{ alignSelf: "center" }}
                                    >
                                        <Row justify={"center"}>
                                            {isPlayer && canWriteScore && (
                                                <>
                                                    <Col span={24}>
                                                        <Typography.Title
                                                            style={{
                                                                textAlign:
                                                                    "center",
                                                            }}
                                                            level={4}
                                                        >
                                                            Как прошла игра?
                                                        </Typography.Title>
                                                    </Col>
                                                    <Col xs={24} md={16}>
                                                        <Controller
                                                            control={control}
                                                            name={"video_link"}
                                                            render={({
                                                                field,
                                                                fieldState,
                                                            }) => (
                                                                <Form.Item
                                                                    layout="vertical"
                                                                    label={
                                                                        "Ссылка на трансляцию"
                                                                    }
                                                                    validateStatus={getFormStatus(
                                                                        fieldState
                                                                            ?.error
                                                                            ?.message,
                                                                    )}
                                                                    help={
                                                                        fieldState
                                                                            ?.error
                                                                            ?.message
                                                                    }
                                                                >
                                                                    <Input
                                                                        {...field}
                                                                        size={
                                                                            "large"
                                                                        }
                                                                        autoComplete={
                                                                            "off"
                                                                        }
                                                                        placeholder="Введите ссылку на YouTube, Twitch или другие платформы"
                                                                    />
                                                                </Form.Item>
                                                            )}
                                                        />
                                                    </Col>
                                                </>
                                            )}
                                            {canWriteScore && (
                                                <Col xs={24} md={16}>
                                                    <Button
                                                        size={"large"}
                                                        block
                                                        type={"primary"}
                                                        htmlType={"submit"}
                                                        loading={isLoading}
                                                    >
                                                        Сохранить результат
                                                    </Button>
                                                </Col>
                                            )}
                                        </Row>
                                    </Col>
                                </Row>
                            </ContentCard>
                        </form>
                    </Col>
                    <Col
                        xs={24}
                        md={8}
                        style={{
                            display: showComplaintsPanel ? undefined : "none",
                        }}
                    >
                        <Row gutter={[8, 24]}>
                            {(isPlayer || isTournamentManagementAvailable) && (
                                <Col span={24}>
                                    <ComplaintsMatchList
                                        params={params}
                                        isAdmin={
                                            isTournamentManagementAvailable
                                        }
                                    />
                                </Col>
                            )}
                            {isPlayer && (
                                <Col span={24}>
                                    <ComplaintsForm params={params} />
                                </Col>
                            )}
                        </Row>
                    </Col>
                    {contextHolder}
                </Row>
            </div>
        </div>
    );
};

export default MatchPage;
