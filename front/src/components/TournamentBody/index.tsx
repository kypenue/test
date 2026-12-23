import { ContentCard } from "@/components/ContentCard";
import { Skeleton, Tabs } from "antd";
import { TournamentInformation } from "@/components/TournamentInformation";
import { TournamentRegulations } from "@/components/TournamentRegulations";
import {
    useParams,
    usePathname,
    useRouter,
    useSearchParams,
} from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import TournamentParticipants from "@/components/TournamentParticipants";
import { TournamentSeries } from "@/components/TournamentSeries";
import { MyGames } from "@/components/MyGames";
import {
    useGetTournamentByIdQuery,
    useGetTournamentRegulationsQuery,
} from "@/services/Tournament/tournament";
import { TabsProps } from "antd/es/tabs";
import { ForecastBetRating } from "@/components/ForecastBetRating";

const tabItems = [
    {
        key: "about",
        children: <TournamentInformation />,
        label: "О турнире",
    },
    {
        key: "regulation",
        children: <TournamentRegulations />,
        label: "Регламент",
    },
    {
        key: "participants",
        children: <TournamentParticipants />,
        label: "Участники",
        disabled: false,
    },
    {
        key: "brackets",
        children: <TournamentSeries />,
        label: "Турнирная сетка",
        disabled: false,
    },
    {
        key: "series",
        children: <MyGames />,
        label: "Мои игры",
        disabled: false,
    },
    {
        key: "forecast_rating",
        children: <ForecastBetRating />,
        label: "Рейтинг поддержки",
        disabled: false,
    },
];
export const TournamentBody = () => {
    const { tournamentId } = useParams<{ tournamentId: string }>();

    const { currentData, isLoading } = useGetTournamentByIdQuery({
        id: tournamentId,
    });

    useGetTournamentRegulationsQuery({
        id: tournamentId,
    });

    const availableTabs = useMemo(
        () =>
            tabItems.reduce(
                (acc, curr) => {
                    if (
                        (curr.key === "about" || curr.key === "/") &&
                        !currentData?.rules_info
                    ) {
                        return acc;
                    }
                    if (curr.key === "regulation" && !currentData?.regulation) {
                        return acc;
                    }
                    if (
                        currentData?.registration_status !== 3 &&
                        (curr.key === "series" ||
                            curr.key === "forecast_rating")
                    ) {
                        return acc;
                    }
                    return (acc ?? []).concat(curr);
                },
                [] as TabsProps["items"],
            ),
        [currentData],
    );

    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Короткие параметры вкладок: tab=... (вкладка турнира) и sub=...
    // (подвкладка турнирной сетки: rounds / rating / bracket).
    // Старые ссылки с tournament_tab и старым tab=... продолжаем понимать.
    const activeKey = useMemo(() => {
        const keys = (availableTabs ?? []).map((item) => item?.key);
        const legacyTop = searchParams.get("tournament_tab");
        const newTop = searchParams.get("tab");
        const raw = legacyTop ?? newTop;
        if (raw && keys.includes(raw)) {
            return raw;
        }
        if (keys.includes("about")) {
            return "about";
        }
        return keys[0] ?? "about";
    }, [availableTabs, searchParams]);

    // Старые ссылки вида ?tournament_tab=brackets&tab=bracket&round=...
    // один раз молча переписываем в короткий формат ?tab=brackets&sub=bracket.
    useEffect(() => {
        const legacyTop = searchParams.get("tournament_tab");
        if (legacyTop === null) {
            return;
        }
        const params = new URLSearchParams(searchParams.toString());
        const oldInner = params.get("tab");
        params.set("tab", legacyTop);
        params.delete("tournament_tab");
        if (
            oldInner &&
            oldInner !== legacyTop &&
            !params.get("sub") &&
            ["rounds", "rating", "bracket"].includes(oldInner)
        ) {
            params.set("sub", oldInner);
        }
        router.replace(`${pathname}?${params.toString()}`);
    }, [searchParams, pathname, router]);

    // При уходе с «Турнирной сетки» чистим параметры выбранного раунда,
    // иначе &round=... и &sub=... остаются в адресе других вкладок.
    const handleTabChangeWithCleanup = (key: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("tab", key);
        params.delete("tournament_tab");
        params.delete("round");
        params.delete("sub");
        router.push(`${pathname}?${params.toString()}`);
    };

    return (
        <ContentCard>
            {availableTabs && !isLoading && (
                <Tabs
                    onChange={handleTabChangeWithCleanup}
                    activeKey={activeKey}
                    items={availableTabs}
                />
            )}
            {isLoading && (
                <div>
                    <Skeleton.Button block={true} />
                    <br />
                    <br />
                    <Skeleton />
                </div>
            )}
        </ContentCard>
    );
};
