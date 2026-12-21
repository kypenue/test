import { useGetGamesQuery } from "@/services/Games/games";
import { Select, type SelectProps } from "antd";
import { useEffect, useMemo } from "react";

interface Props {
    gameId: number | null;
    setGameId: (id: number) => void;
}

export const RatingGameSelector = ({ setGameId, gameId }: Props) => {
    const { data: games, isLoading } = useGetGamesQuery();

    const onChange: SelectProps["onChange"] = (value) => {
        setGameId(value);
    };

    const items = useMemo(
        () =>
            [...(games ?? [])]
                .sort((a, b) =>
                    a.name.localeCompare(b.name, "ru", {
                        numeric: true,
                        sensitivity: "base",
                    }),
                )
                .map((game) => ({
                    id: game.id,
                    value: game.id,
                    label: game.name,
                })),
        [games],
    );

    useEffect(() => {
        if (items.length > 0) {
            const defaultGame =
                items.find((item) => item.label === "EA FC27") ??
                items[items.length - 1];
            if (defaultGame?.value) {
                setGameId(defaultGame.value);
            }
        }
    }, [items]);

    return (
        <Select
            popupMatchSelectWidth={false}
            loading={isLoading}
            options={items}
            value={gameId}
            onChange={onChange}
        />
    );
};
