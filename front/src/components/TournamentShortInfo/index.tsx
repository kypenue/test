import { Skeleton, Tag, Tooltip, Typography } from "antd";
import { useEffect, useState } from "react";
import s from "./style.module.scss";
import GameIcon from "../../../public/icons/game-controller.svg";
import PlatformIcon from "../../../public/icons/platform.svg";
import IdCardIcon from "../../../public/icons/identification-card.svg";
import { ApartmentOutlined, TeamOutlined } from "@ant-design/icons";
import { useGetTournamentByIdQuery } from "@/services/Tournament/tournament";
import { BRACKETS_TYPES_TEXT } from "@/shared/constants/bracketsTypes";

export interface TournamentShortInfoProps {
    tournamentId: string;
}

// На телефоне плитки листаются пальцем, на остальных экранах — всегда в одну строку
const MOBILE_BREAKPOINT = 768;

export const TournamentShortInfo = ({
    tournamentId,
}: TournamentShortInfoProps) => {
    const { currentData, isLoading } = useGetTournamentByIdQuery({
        id: tournamentId,
    });

    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`);
        const onChange = () => setIsMobile(mql.matches);
        onChange();
        mql.addEventListener("change", onChange);
        return () => mql.removeEventListener("change", onChange);
    }, []);

    const stagesText = currentData?.stages
        ?.map((stage) => BRACKETS_TYPES_TEXT[stage.stage_type])
        .join(" > ");

    const tags = currentData ? (
        <>
            <Tag
                color="transparent"
                icon={<GameIcon height={24} fill={"white"} />}
                bordered
                className={s.tag}
            >
                <span className={s.value}>{currentData.game?.name}</span>
                <Typography.Text type={"secondary"} className={s.label}>
                    игра
                </Typography.Text>
            </Tag>
            <Tag
                color="transparent"
                icon={<IdCardIcon height={24} fill={"white"} />}
                bordered
                className={s.tag}
            >
                <span className={s.value}>От {currentData.min_age} лет</span>
                <Typography.Text type={"secondary"} className={s.label}>
                    возрастное ограничение
                </Typography.Text>
            </Tag>
            <Tag
                color="transparent"
                icon={<PlatformIcon height={24} fill={"white"} />}
                bordered
                className={s.tag}
            >
                <Tooltip
                    title={currentData.platforms
                        .map((platform) => platform.name)
                        .join(" / ")}
                >
                    <span className={s.value}>
                        {currentData.platforms
                            .map((platform) => platform.name)
                            .join(" / ")}
                    </span>
                </Tooltip>
                <Typography.Text type={"secondary"} className={s.label}>
                    платформы
                </Typography.Text>
            </Tag>
            {/*<Tag*/}
            {/*    icon={<CalendarOutlined height={24} color={"white"} />}*/}
            {/*    color="transparent"*/}
            {/*    bordered*/}
            {/*    className={s.tag}*/}
            {/*>*/}
            {/*    {dayjs(currentData.tournament_start).format("DD MMMM")}{" "}*/}
            {/*    - &nbsp;*/}
            {/*    {dayjs(currentData.tournament_end).format("DD MMMM")}*/}
            {/*</Tag>*/}
            <Tag
                color="transparent"
                icon={<TeamOutlined height={24} color={"white"} />}
                bordered
                className={s.tag}
            >
                <span className={s.value}>
                    {currentData.should_limit_participants
                        ? `${currentData.participants_number} уч.`
                        : "Не ограничено"}
                </span>
                <Typography.Text type={"secondary"} className={s.label}>
                    количество участников
                </Typography.Text>
            </Tag>
            <Tag
                color="transparent"
                icon={<ApartmentOutlined height={24} color={"white"} />}
                bordered
                className={s.tag}
            >
                {/*{currentData?.stages?.length === 1*/}
                {/*    ? BRACKETS_TYPES_TEXT[*/}
                {/*          currentData?.stages[0]?.stage_type*/}
                {/*      ]*/}
                {/*    : "Комплексный турнир"}*/}
                <Tooltip title={stagesText}>
                    <span className={s.value}>{stagesText}</span>
                </Tooltip>
                <Typography.Text type={"secondary"} className={s.label}>
                    формат
                </Typography.Text>
            </Tag>
        </>
    ) : null;

    return (
        <>
            {isLoading && (
                <Skeleton.Input
                    style={{ height: 75, marginLeft: 16 }}
                    block
                    active
                    size={"large"}
                />
            )}
            {currentData &&
                (isMobile ? (
                    <div className={s.carousel}>{tags}</div>
                ) : (
                    <div className={s.info}>{tags}</div>
                ))}
        </>
    );
};
