import * as yup from "yup";
import { InferType } from "yup";

export const MAX_COMMENT_LENGTH = 1024;
export const MAX_COMMENT_INPUT_LENGTH = 5000;

export const complaintsSchema = yup
    .object({
        comment: yup
            .string()
            .min(2, "Минимум 2 символа")
            .max(MAX_COMMENT_LENGTH, "Не больше 1024 символов")
            .required("Введите текст жалобы"),
    });

export type ComplaintsSchema = InferType<typeof complaintsSchema>;
