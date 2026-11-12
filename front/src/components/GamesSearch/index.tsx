import { Controller, useFormContext } from "react-hook-form";
import { Col, Empty, Flex, Form, Input, Row, Spin } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useDebounceValue } from "usehooks-ts";
import { useGetGamesQuery } from "@/services/Games/games";
import CardSelector from "@/components/CardsSelector";
import { getFormStatus } from "@/shared/lib/getFormStatus";
import { GameModel } from "@/shared/types/models/Games";

export const GamesSearch = () => {
    const form = useFormContext();

    const [debouncedGameSearch, setGameSearch] = useDebounceValue("", 500);
    const { currentData, isLoading } = useGetGamesQuery();

    const filteredGames =
        currentData
            ?.filter((game: GameModel) =>
                game.name.toLowerCase().includes(debouncedGameSearch.toLowerCase()),
            )
            .slice()
            .sort((a: GameModel, b: GameModel) => {
                const numA = parseInt(a.name.match(/\d+/)?.[0] ?? "0", 10);
                const numB = parseInt(b.name.match(/\d+/)?.[0] ?? "0", 10);
                return numA - numB;
            })
            .map((game: GameModel) => ({
                ...game,
                // На этой странице показываем большую карточку (cover_image),
                // а не маленькую иконку (image), которая используется на главной.
                image: game.cover_image ?? game.image,
            })) ?? [];

    return (
        <div>
            <Row gutter={[16, 16]}>
                <Col xs={24}>
                    <Input
                        prefix={<SearchOutlined />}
                        placeholder="Введите название игры"
                        size={"large"}
                        onChange={(e) => setGameSearch(e.target.value)}
                    />
                </Col>
                <Col xs={24}>
                    {isLoading && (
                        <Flex
                            vertical={true}
                            gap={16}
                            align={"center"}
                            justify={"center"}
                        >
                            <Spin />
                            <p>Загружаем список игр</p>
                        </Flex>
                    )}
                    {!isLoading && !filteredGames?.length && (
                        <Empty description={"Игры не найдены"} />
                    )}
                    {!isLoading && !!filteredGames?.length && (
                        <Controller
                            control={form.control}
                            name={`game_id`}
                            render={({ field, fieldState }) => (
                                <Form.Item
                                    validateStatus={getFormStatus(
                                        fieldState?.error?.message,
                                    )}
                                    help={fieldState?.error?.message}
                                >
                                    <CardSelector
                                        options={filteredGames ?? []}
                                        titlePill={true}
                                        {...field}
                                    />
                                </Form.Item>
                            )}
                        />
                    )}
                </Col>
            </Row>
        </div>
    );
};
