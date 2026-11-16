import { MessageInstance } from "antd/es/message/interface";
import { SerializedError } from "@reduxjs/toolkit";
import { BadRequestResponse } from "@/services/Auth/user.model";
import { FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { isNull } from "lodash";

/**
 * Сервер иногда отдаёт машинные коды ошибок (fastapi-users) вместо текста.
 * Показываем пользователю понятную фразу, остальные detail не трогаем.
 */
const ERROR_CODE_TEXT: Record<string, string> = {
    LOGIN_BAD_CREDENTIALS: "Неверный логин или пароль",
    LOGIN_USER_NOT_VERIFIED:
        "Аккаунт не подтверждён. Проверьте почту и перейдите по ссылке из письма",
    REGISTER_USER_ALREADY_EXISTS:
        "Пользователь с таким email уже зарегистрирован",
    RESET_PASSWORD_BAD_TOKEN:
        "Ссылка для сброса пароля недействительна или устарела",
    VERIFY_USER_BAD_TOKEN:
        "Ссылка подтверждения недействительна или устарела",
    UPDATE_USER_EMAIL_ALREADY_EXISTS: "Этот email уже используется",
};

const humanizeError = (detail: unknown) => {
    if (typeof detail !== "string") {
        return `${detail}`;
    }
    return ERROR_CODE_TEXT[detail] ?? detail;
};

export const getErrorMessage = (
    error: BadRequestResponse | FetchBaseQueryError | SerializedError | null,
    message: MessageInstance,
    content?: string,
) => {
    console.log(error);
    if (!error) {
        return message.error({
            content,
        });
    }

    // Сетевые ошибки не приходят с телом ответа, поэтому раньше форма
    // молчала. Показываем понятный текст: чаще всего это недоступный API
    // (например, на телефоне не проброшен порт бэкенда).
    if (
        "status" in error &&
        (error.status === "FETCH_ERROR" || error.status === "TIMEOUT_ERROR")
    ) {
        return message.error({
            content:
                content ??
                (error.status === "TIMEOUT_ERROR"
                    ? "Сервер не ответил вовремя. Попробуйте ещё раз."
                    : "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз."),
        });
    }

    if ("data" in error && error.data) {
        if (
            // @ts-ignore ts mistake
            "detail" in error?.data &&
            typeof error.data.detail === "object"
        ) {
            if (!isNull(error.data.detail) && "reason" in error?.data.detail) {
                return message.error({
                    content: humanizeError(error.data.detail.reason),
                });
            }
            if (!isNull(error.data.detail) && "msg" in error?.data.detail) {
                return message.error({
                    content: humanizeError(error.data.detail.msg),
                });
            }
            if (
                Array.isArray(error.data.detail) &&
                error.data.detail.length > 0
            ) {
                return message.error({
                    content: humanizeError(error.data.detail[0].msg),
                });
            }
        }
        // @ts-ignore ts mistake
        if ("detail" in error?.data && typeof error.data.detail === "string") {
            message.error({ content: humanizeError(error.data.detail) });
        }
    }
};
