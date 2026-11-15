import * as yup from "yup";
import { InferType } from "yup";
import { findCountry } from "@/shared/constants/countries";
import { getUsernameError } from "@/shared/constants/username";

export const profileSchema = yup
    .object({
        email: yup
            .string()
            .trim()
            .email("Некорректный формат почты")
            .min(2, "Минимум 2 символа")
            .max(70, "Не больше 70 символов")
            .required("Введите email"),
        name: yup
            .string()
            .min(2, "Минимум 2 символа")
            .max(50, "Не больше 50 символов")
            .required("Введите имя"),
        surname: yup
            .string()
            .trim()
            .min(2, "Минимум 2 символа")
            .max(50, "Не больше 50 символов")
            .required("Введите фамилию"),
        birth_date: yup.string().required("Введите дату рождения"),
        username: yup
            .string()
            .trim()
            .required("Введите ник")
            .test("username", "", function (value) {
                // Проверка длины/символов/зарезервированных слов — в одном
                // месте, чтобы совпадать с сервером (username.py).
                if (!value) {
                    return true;
                }
                const error = getUsernameError(value);
                if (error) {
                    return this.createError({ message: error });
                }
                return true;
            }),
    })
    .required();

export type ProfileSchema = InferType<typeof profileSchema>;

export const panelProfileSchema = yup
    .object({
        // trim() убирает случайные пробелы, а test() не даёт сохранить
        // подпись поля («Страна») вместо выбранного значения.
        city: yup.string().trim(),
        country: yup
            .string()
            .trim()
            .test(
                "known-country",
                "Выберите страну из списка",
                (value) => !value || Boolean(findCountry(value)),
            ),
    })
    .concat(profileSchema);

export type PanelProfileSchema = InferType<typeof panelProfileSchema>;
