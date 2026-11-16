"use client";

import { useEffect, useMemo, useState } from "react";
import {
    Avatar,
    Button,
    Flex,
    Form,
    List,
    Select,
    message,
} from "antd";
import { CloseOutlined, DownOutlined } from "@ant-design/icons";
import { ContentCard } from "@/components/ContentCard";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useGetCommunitiesQuery } from "@/services/Communities/community";
import { useSetTournamentReglamentMutation } from "@/services/Tournament/tournament";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import { TournamentModel } from "@/shared/types/models/Tournament";

export interface TournamentSpaceSettingsProps {
    tournamentId: number;
    community?: TournamentModel["community"];
}

/**
 * Привязка уже существующего турнира к пространству.
 *
 * Турнир может быть личным или принадлежать другому пространству —
 * здесь его можно перенести в своё пространство или отвязать.
 */
export const TournamentSpaceSettings = ({
    tournamentId,
    community,
}: TournamentSpaceSettingsProps) => {
    const { currentData: user } = useGetCurrentUserQuery();
    const { currentData: communities, isLoading } = useGetCommunitiesQuery(
        { creator_id: user?.id, per_page: 100 },
        { skip: !user?.id },
    );
    const [updateTournament, { isLoading: isSaving }] =
        useSetTournamentReglamentMutation();
    const [messageApi, contextHolder] = message.useMessage();

    const [communityId, setCommunityId] = useState<string | undefined>(
        community?.id,
    );

    useEffect(() => {
        setCommunityId(community?.id);
    }, [community?.id]);

    const communitiesById = useMemo(
        () =>
            new Map(
                (communities?.payload ?? []).map((item) => [item.id, item]),
            ),
        [communities],
    );

    // Текущее пространство может быть чужим (турнир создан в другом
    // пространстве) — его нет в списке «моих». Добавляем его в карту
    // вручную, чтобы в поле было читаемое название и аватар, а не UUID.
    const resolvedCommunitiesById = useMemo(() => {
        const map = new Map<string, { title: string; avatar?: { object_key: string } | null }>();
        communitiesById.forEach((item, id) => {
            map.set(id, { title: item.title, avatar: item.avatar });
        });
        if (community) {
            map.set(community.id, {
                title: community.title,
                avatar: community.avatar,
            });
        }
        return map;
    }, [communitiesById, community]);

    const options = useMemo(() => {
        const items = (communities?.payload ?? []).map((item) => ({
            value: item.id,
            label: item.title,
        }));
        if (community && !items.some((item) => item.value === community.id)) {
            items.unshift({ value: community.id, label: community.title });
        }
        return items;
    }, [communities, community]);

    const handleSave = async () => {
        const res = await updateTournament({
            id: tournamentId,
            community_id: communityId ?? null,
        });

        if ("error" in res && res.error) {
            getErrorMessage(res.error, messageApi);
            return;
        }

        messageApi.success(
            communityId
                ? "Турнир добавлен в пространство"
                : "Турнир отвязан от пространства",
        );
    };

    return (
        <ContentCard
            title="Пространство"
            titlePaddingBottom={8}
            style={{ paddingBottom: 8 }}
        >
            {contextHolder}
            <Form layout="vertical">
                <Form.Item
                    label="Пространство турнира"
                    style={{ marginBottom: 0 }}
                    extra={
                        <div style={{ margin: "8px 0 0" }}>
                            Добавьте существующий турнир в пространство или
                            перенесите его в другое. Список содержит
                            пространства, которыми вы управляете.
                        </div>
                    }
                >
                    <Flex gap={12} align="center" wrap>
                        <Select
                            className="cuply-space-select"
                            style={{ flex: "1 1 320px", minWidth: 240 }}
                            size="large"
                            showSearch
                            allowClear={false}
                            loading={isLoading}
                            value={communityId}
                            onChange={setCommunityId}
                            placeholder="Без пространства"
                            optionFilterProp="label"
                            options={options}
                            suffixIcon={
                                <span
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 8,
                                    }}
                                >
                                    {communityId && (
                                        <span
                                            role="button"
                                            aria-label="Очистить пространство"
                                            onMouseDown={(event) => {
                                                event.preventDefault();
                                                event.stopPropagation();
                                            }}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                setCommunityId(undefined);
                                            }}
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                width: 16,
                                                height: 16,
                                                borderRadius: "50%",
                                                background:
                                                    "rgba(255,255,255,0.18)",
                                                cursor: "pointer",
                                            }}
                                        >
                                            <CloseOutlined
                                                style={{ fontSize: 9 }}
                                            />
                                        </span>
                                    )}
                                    <DownOutlined style={{ fontSize: 10 }} />
                                </span>
                            }
                            labelRender={(props) => {
                                const item = resolvedCommunitiesById.get(
                                    props.value as string,
                                );
                                return (
                                    <Flex align="center" gap={8}>
                                        <Avatar
                                            size="small"
                                            src={
                                                item?.avatar
                                                    ? getStaticImage(
                                                          item.avatar
                                                              .object_key,
                                                      )
                                                    : getStaticImage()
                                            }
                                        />
                                        <span>{props.label}</span>
                                    </Flex>
                                );
                            }}
                            /* Меню рендерим рядом с полем: при скролле
                               страницы оно не отрывается от инпута. */
                            getPopupContainer={(trigger) =>
                                (trigger.parentElement as HTMLElement) ??
                                document.body
                            }
                            optionRender={(option) => {
                                const item = resolvedCommunitiesById.get(
                                    option.value as string,
                                );
                                if (!item) {
                                    return option.label;
                                }
                                return (
                                    <List>
                                        <List.Item style={{ padding: 0 }}>
                                            <List.Item.Meta
                                                avatar={
                                                    <Avatar
                                                        src={
                                                            item.avatar
                                                                ? getStaticImage(
                                                                      item.avatar
                                                                          .object_key,
                                                                  )
                                                                : getStaticImage()
                                                        }
                                                    />
                                                }
                                                title={item.title}
                                                description="Пространство"
                                            />
                                        </List.Item>
                                    </List>
                                );
                            }}
                        />
                        <Button
                            type="primary"
                            loading={isSaving}
                            onClick={handleSave}
                            style={{ width: 150 }}
                        >
                            Сохранить
                        </Button>
                    </Flex>
                </Form.Item>
            </Form>
        </ContentCard>
    );
};
