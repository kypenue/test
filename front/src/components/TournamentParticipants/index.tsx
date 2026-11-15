"use client";
import { Col, Input, Row, Table, Typography } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import {
    useGetTournamentByIdQuery,
    useGetTournamentParticipantsQuery,
} from "@/services/Tournament/tournament";
import { useParams } from "next/navigation";
import { ParticipantsModel } from "@/shared/types/models/Tournament";
import Link from "next/link";
import { CountryFlag } from "@/components/CountryFlag";
import React, { useEffect, useState } from "react";
import { AlignType } from "rc-table/es/interface";
import { TeamLogo } from "../TournamentPlaying/TeamLogo";
import { useMemo } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { useToken } from "@/shared/hooks/useToken";
import { AuthRequiredPrompt } from "@/components/AuthRequiredPrompt";
import { rememberRequestedTab } from "@/shared/lib/pendingTab";
import { PlatformIcon } from "@/components/PlatformIcon";
import { useDebounceValue } from "usehooks-ts";
import { UserAvatar } from "@/components/UserAvatar";
import s from "./style.module.scss";

const columns = [
    {
        title: "Аккаунт",
        dataIndex: "account",
        key: "account",

        render: (item: ParticipantsModel["account"]) => {
            return (
                <div className={s.accountCell}>
                    <UserAvatar photo={item.user.photo_url} size={40} />
                    <div>
                        {/* Сверху — никнейм на сайте (он же адрес профиля),
                            снизу — игровой аккаунт и иконка платформы. */}
                        <Link
                            href={`/${item.user.username}`}
                            className={s.nickname}
                        >
                            {item.user.username}
                        </Link>
                        <div className={s.gameRow}>
                            <span className={s.gameLogin}>{item.login}</span>
                            <PlatformIcon
                                platformName={item.platform.name}
                                size={16}
                            />
                        </div>
                    </div>
                </div>
            );
        },
    },
    {
        title: "Имя",
        dataIndex: ["account", "user"],
        key: "account",
        render: (item: ParticipantsModel["account"]["user"]) => {
            return (
                <Typography.Text style={{ fontSize: 16 }}>
                    {`${item?.surname} ${item?.name}`}
                </Typography.Text>
            );
        },
    },
    // {
    //     title: "Пользователь",
    //     dataIndex: ["account", "user"],
    //     key: "account",
    //     render: (item: ParticipantsModel["account"]["user"]) => {
    //         return (
    //             <Link href={`/account/${item.id}`}>
    //                 {item?.name}&nbsp;{item?.surname}
    //             </Link>
    //         );
    //     },
    // },
    {
        title: "Местоположение",
        dataIndex: ["account"],
        key: "geo",
        align: "right" as AlignType,
        render: (item: ParticipantsModel["account"]) => {
            return (
                <span>
                    <CountryFlag
                        country={item?.user.country as string}
                        width={16}
                        height={16}
                    />{" "}
                    &nbsp;
                    {item?.user?.city}
                </span>
            );
        },
    },
];

const TournamentParticipants = () => {
    const { isTokenAvailable } = useToken();
    const [pageSize, setPageSize] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [search, setSearch] = useState("");
    const [debouncedSearch] = useDebounceValue(search, 400);
    const { tournamentId } = useParams<{ tournamentId: string }>();

    useEffect(() => {
        setCurrentPage(1);
    }, [debouncedSearch]);

    const {
        data: participantsWithTeam,
        isLoading: isLoadingParticipantsWithTeam,
    } = useGetTournamentParticipantsQuery(
        isTokenAvailable
            ? {
                  id: tournamentId,
                  // team_id__isnull: true,
                  // is_team_shown: false,
                  per_page: pageSize,
                  order_by: "updated_at",
                  page: currentPage,
                  status: 3,
                  ...(debouncedSearch.trim() && {
                      search: debouncedSearch.trim(),
                  }),
              }
            : skipToken,
    );

    const { currentData: tournamentData } = useGetTournamentByIdQuery({
        id: tournamentId,
    });

    const finalColumns = useMemo(() => {
        if (tournamentData?.teams_used) {
            const team = {
                title: "Команда",
                dataIndex: "team",
                key: "team",
                render: (item: ParticipantsModel["team"]) => {
                    if (!item) return;
                    return (
                        <Row align={"middle"} gutter={[8, 8]}>
                            <Col>
                                <TeamLogo team={item} />
                            </Col>
                            <Col>
                                <Typography.Title level={5}>
                                    {item?.name}
                                </Typography.Title>
                            </Col>
                        </Row>
                    );
                },
            };
            // @ts-ignore
            return columns.toSpliced(2, 0, team);
        }
        return [...columns];
    }, [tournamentData?.teams_used]);

    if (!isTokenAvailable) {
        return (
            <AuthRequiredPrompt
                text="Для просмотра участников необходимо"
                onLinkClick={() => rememberRequestedTab("participants")}
            />
        );
    }

    return (
        <div style={{ height: "100%" }}>
            <Input
                allowClear
                size="large"
                prefix={<SearchOutlined />}
                placeholder="Поиск по нику или игровому аккаунту"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: "100%", marginBottom: 12 }}
            />
            {participantsWithTeam && (
                <Table
                    loading={isLoadingParticipantsWithTeam}
                    dataSource={participantsWithTeam.payload}
                    columns={finalColumns}
                    pagination={{
                        defaultPageSize: pageSize,
                        total: participantsWithTeam.total_count,
                        current: participantsWithTeam.page,
                        pageSizeOptions: [10, 20, 50, 100, 500, 1000, 10000],
                    }}
                    onChange={(pagination) => {
                        setCurrentPage(pagination.current ?? 0);
                        setPageSize(pagination.pageSize ?? 10);
                    }}
                />
            )}
        </div>
    );
};

export default TournamentParticipants;
