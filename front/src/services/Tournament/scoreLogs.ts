import { Api as api } from "../api";
import { PaginatedResponse } from "@/shared/types/models/common";

export interface MatchScoreLogItem {
    id: number;
    tournament_id: number;
    stage_id: string | null;
    series_id: string | null;
    match_id: string;
    user_id: number | null;
    user_role: string | null;
    username: string | null;
    user_full_name: string | null;
    action: string;
    old_home_score: number | null;
    new_home_score: number | null;
    old_guest_score: number | null;
    new_guest_score: number | null;
    old_status: string | null;
    new_status: string | null;
    series_number: number | null;
    match_number: number | null;
    home_player_name: string | null;
    guest_player_name: string | null;
    created_at: string | null;
}

export interface MatchScoreLogMatchOption {
    id: string;
    series_id: string | null;
    series_number: number | null;
    match_number: number | null;
    home_player_name: string | null;
    guest_player_name: string | null;
}

export interface GetMatchScoreLogsArgs {
    tournamentId: string | number;
    page?: number;
    per_page?: number;
    match_id?: string;
}

const scoreLogsApi = api.injectEndpoints({
    endpoints: (build) => ({
        getMatchScoreLogs: build.query<
            PaginatedResponse<Array<MatchScoreLogItem>>,
            GetMatchScoreLogsArgs
        >({
            query: ({ tournamentId, ...params }) => ({
                url: `/tournaments/${tournamentId}/score-logs`,
                params,
            }),
        }),
        getMatchScoreLogMatches: build.query<
            Array<MatchScoreLogMatchOption>,
            { tournamentId: string | number }
        >({
            query: ({ tournamentId }) => ({
                url: `/tournaments/${tournamentId}/score-logs/matches`,
            }),
        }),
    }),
    overrideExisting: false,
});

export const {
    useGetMatchScoreLogsQuery,
    useGetMatchScoreLogMatchesQuery,
} = scoreLogsApi;
