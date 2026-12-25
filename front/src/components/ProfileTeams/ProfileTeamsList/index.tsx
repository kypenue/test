import { useGetCurrentUserQuery } from "@/services/User/user";
import { useGetProfileTeamsQuery } from "@/services/Teams";
import { skipToken } from "@reduxjs/toolkit/query";
import { Col, Empty, Row } from "antd";
import { TeamItem } from "./TeamItem";
import { useFormContext, useWatch } from "react-hook-form";
import { useDebounceValue } from "usehooks-ts";

export const ProfileTeamsList = () => {
    const { control } = useFormContext();
    const gameId = useWatch({
        control,
        name: "gameId",
        defaultValue: "all",
    });
    const search = useWatch({
        control,
        name: "search",
        defaultValue: "",
    });
    const [debouncedSearch] = useDebounceValue(search ?? "", 300);
    const { currentData } = useGetCurrentUserQuery();

    const normalizedSearch = String(debouncedSearch ?? "").trim();

    const { data } = useGetProfileTeamsQuery(
        currentData
            ? {
                  creator_id: currentData.id,
                  game_id: gameId === "all" ? undefined : gameId,
                  ...(normalizedSearch ? { search: normalizedSearch } : {}),
                  // Команды пользователя показываем без ограничения
                  // первой страницей пагинатора.
                  per_page: 1000,
              }
            : skipToken,
    );

    if (data && data.payload.length === 0) {
        return (
            <Empty
                description={
                    normalizedSearch ? "Команды не найдены" : undefined
                }
            />
        );
    }

    return (
        <Row gutter={[16, 16]}>
            <Col xs={24}>
                {data?.payload.map((item) => (
                    <TeamItem {...item} key={item.id} />
                ))}
            </Col>
        </Row>
    );
};
