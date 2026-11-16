import { Api as api } from "../api";
import {
    AuthenticateArg,
    AuthenticateResponse,
    GetAllUserArg,
    GetCityArg,
    GetCityResponse,
    GetCountryArg,
    GetCountryResponse,
    GetCurrentUserArg,
    GetUserByIdArg,
    GetUserByIdResponse,
} from "@/services/User/user.model";
import { PaginatedResponse } from "@/shared/types/models/common";
import { UserModel } from "@/shared/types/models/User";
import { useToken } from "@/shared/hooks/useToken";

export const addTagTypes = [
    "USER",
    "TOKEN",
    "CURRENT_USER",
    "DICTIONARY",
    "CURRENT_USER_INFO",
    "ALL_USERS",
] as const;
const userApi = api
    .enhanceEndpoints({
        addTagTypes,
    })
    .injectEndpoints({
        endpoints: (build) => ({
            getUserById: build.query<GetUserByIdResponse, GetUserByIdArg>({
                query: (queryArg) => ({ url: `/users/${queryArg}` }),
                providesTags: ["USER"],
                transformResponse: (data: GetUserByIdResponse) => {
                    return {
                        ...data,
                        birth_date: data.birth_date
                            .split("-")
                            .reverse()
                            .join("."),
                    };
                },
            }),
            // Запросов "дай фото" больше нет: URL приходит в
            // UserModel.photo_url, а null означает "фото нет" —
            // рисуем плейсхолдер и сеть не трогаем.
            deletePhoto: build.mutation<any, void>({
                query: () => ({
                    url: `/uploads/files/profile-photo`,
                    method: "DELETE",
                }),
                // photo_url — часть /users/current и /users/{id}, поэтому
                // после удаления обновляем и данные пользователя.
                invalidatesTags: ["CURRENT_USER", "CURRENT_USER_INFO", "USER"],
            }),
            authenticate: build.query<AuthenticateResponse, AuthenticateArg>({
                query: (queryArg) => ({
                    url: `/token`,
                    method: "POST",
                    body: queryArg,
                }),
                providesTags: ["CURRENT_USER"],
            }),
            updateUser: build.mutation<
                GetUserByIdResponse,
                Partial<GetUserByIdResponse>
            >({
                query: ({ id, ...body }) => ({
                    url: `/users/${id}`,
                    method: "PATCH",
                    body,
                }),
                invalidatesTags: ["CURRENT_USER_INFO", "USER"],
            }),
            getAllUsers: build.query<
                PaginatedResponse<Array<UserModel>>,
                GetAllUserArg
            >({
                query: (params) => ({ url: `/users/`, params }),
                providesTags: ["ALL_USERS"],
            }),
            getCurrentUser: build.query<GetUserByIdResponse, GetCurrentUserArg>(
                {
                    query: () => ({ url: `/users/current` }),
                    providesTags: ["CURRENT_USER_INFO"],
                    transformResponse: (data: GetUserByIdResponse) => {
                        return {
                            ...data,
                            birth_date: data.birth_date
                                .split("-")
                                .reverse()
                                .join("."),
                        };
                    },
                },
            ),
            verifyTelegram: build.mutation<
                VerifyTelegramResponse,
                VerifyTelegramRequest
            >({
                query: (body) => ({
                    url: `/telegram/create-verification-code`,
                    method: "POST",
                    body,
                }),
                invalidatesTags: ["CURRENT_USER_INFO"],
            }),
            getCountry: build.query<GetCountryResponse, GetCountryArg>({
                query: (queryArg) => ({
                    url: `/addresses/country-suggestions`,
                    method: "POST",
                    body: queryArg,
                }),
                providesTags: ["DICTIONARY"],
            }),
            getCity: build.query<GetCityResponse, GetCityArg>({
                query: (queryArg) => ({
                    url: `/addresses/city-suggestions`,
                    method: "POST",
                    body: queryArg,
                }),
                providesTags: ["DICTIONARY"],
            }),
        }),
        overrideExisting: false,
    });
export { userApi };

export const {
    useGetCurrentUserQuery: useGetCurrentUserQueryRaw,
    useLazyGetCurrentUserQuery,
    useGetUserByIdQuery,
    useUpdateUserMutation,
    useVerifyTelegramMutation,
    useGetCountryQuery,
    useGetCityQuery,
    useDeletePhotoMutation,
    useGetAllUsersQuery,
} = userApi;

type CurrentUserQueryArgs = Parameters<typeof useGetCurrentUserQueryRaw>;

/**
 * /users/current имеет смысл запрашивать только при наличии токена.
 *
 * Анонимно бэкенд отвечает 401, а часть страниц (например, страница серии)
 * теперь доступна без входа. Без этого хука каждый такой заход оставлял бы
 * в консоли ошибку 401. Пропущенный запрос ведёт себя как «пользователя нет».
 */
export const useGetCurrentUserQuery = (
    arg?: CurrentUserQueryArgs[0],
    options?: CurrentUserQueryArgs[1],
) => {
    const { token } = useToken();

    return useGetCurrentUserQueryRaw(arg, {
        ...options,
        skip: !token || Boolean(options?.skip),
    });
};
