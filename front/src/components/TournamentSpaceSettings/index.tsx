"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar, Button, Flex, Form, List, Select, Typography, message } from "antd";
import { ContentCard } from "@/components/ContentCard";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useGetCommunitiesQuery } from "@/services/Communities/community";
import { useSetTournamentReglamentMutation } from "@/services/Tournament/tournament";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";

export interface TournamentSpaceSettingsProps {
    tournamentId: number;
    community?: { id: string; title: string } | null;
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

    const options = useMemo(
        () =>
            (communities?.payload ?? []).map((item) => ({
                value: item.id,
                label: item.title,
            })),
        [communities],
    );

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
        <ContentCard title="Пространство">
            {contextHolder}
            <Form layout="vertical">
                <Form.Item
                    label="Пространство турнира"
                    extra="Добавьте существующий турнир в пространство или перенесите его в другое. Список содержит пространства, которыми вы управляете."
                >
                    <Flex gap={12} align="center" wrap>
                        <Select
                            style={{ flex: "1 1 320px", minWidth: 240 }}
                            size="large"
                            showSearch
                            allowClear
                            loading={isLoading}
                            value={communityId}
                            onChange={setCommunityId}
                            placeholder="Без пространства"
                            optionFilterProp="label"
                            options={options}
                            optionRender={(option) => {
                                const item = communitiesById.get(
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
                                                                : undefined
                                                        }
                                                    >
                                                        {!item.avatar
                                                            ? "🤝"
                                                            : null}
                                                    </Avatar>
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
                        >
                            Сохранить
                        </Button>
                    </Flex>
                </Form.Item>
                {community && (
                    <Typography.Text type="secondary">
                        Сейчас турнир привязан к пространству «
                        {community.title}».
                    </Typography.Text>
                )}
            </Form>
        </ContentCard>
    );
};
