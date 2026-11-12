import * as yup from "yup";
import { InferType } from "yup";

export const loginSchema = yup
    .object({
        login: yup.string().trim().required("Введите никнейм или email"),
        password: yup.string().required("Введите пароль"),
    })
    .required();

export type LoginSchema = InferType<typeof loginSchema>;
