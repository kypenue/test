import * as yup from "yup";
import dayjs, { Dayjs } from "dayjs";
import { REGISTRATION_TYPES } from "@/shared/constants/tournament";
import { BRACKETS_TYPES } from "@/shared/constants/bracketsTypes";

const wildcardStageSchema = yup
    .object()
    .shape({
        game_number: yup
            .number()
            .required("Введите количество игр в раунде")
            .oneOf([1, 3, 5, 7, 9, 11], "Выберите нечетное число")
            .max(11, "Максимальное число игр - 11")
            .typeError("Введите число"),
    })
    .nullable();

const swissStageSchema = yup
    .object()
    .shape({
        stage_type: yup.string().required("Выберите тип"),
        add_intermediate: yup.boolean(),
        intermediate_type: yup
            .string()
            .required("Необходимо выбрать промежуточный этап WildCard"),
    })
    .nullable();

const doubleEliminationStageSchema = yup
    .object()
    .shape({
        game_number: yup
            .number()
            .required("Введите количество игр в раунде")
            .oneOf([1, 3, 5, 7, 9, 11], "Выберите нечетное число")
            .max(11, "Максимальное число игр - 11")
            .typeError("Введите число"),
        final_game_number: yup
            .number()
            .oneOf([1, 3, 5, 7, 9, 11], "Выберите нечетное число")
            .max(11, "Максимальное число игр - 11")
            .required("Введите количество игр в финале")
            .typeError("Введите число"),
        winner_bracket_advantage: yup.boolean(),
    })
    .nullable();

const singleEliminationStageSchema = yup
    .object()
    .shape({
        game_number: yup
            .number()
            .required("Введите количество игр в раунде")
            .oneOf([1, 3, 5, 7, 9, 11], "Выберите нечетное число")
            .max(11, "Максимальное число игр - 11")
            .typeError("Введите число"),
        final_game_number: yup
            .number()
            .oneOf([1, 3, 5, 7, 9, 11], "Выберите нечетное число")
            .max(11, "Максимальное число игр - 11")
            .required("Введите количество игр в финале")
            .typeError("Введите число"),
        winner_bracket_advantage: yup.boolean(),
    })
    .nullable();

const stagesSchema = yup.object().shape({
    stage_type: yup
        .string<keyof typeof BRACKETS_TYPES>()
        .required("Укажите тип этапа"),
    order_number: yup.number(),
    round_switch_mode: yup
        .string<"MANUAL" | "AUTO">()
        .oneOf(["MANUAL", "AUTO"])
        .default("MANUAL"),
    se_stage: singleEliminationStageSchema,
    swiss_stage: swissStageSchema,
    de_stage: doubleEliminationStageSchema,
    league_stage: yup.object().nullable(),
    wildcard_stage: wildcardStageSchema,
});

export const tournamentSchema = yup
    .object({
        game_id: yup.string().trim().required("Выберите игру"),
        community_id: yup.string().trim(),
        // Личный турнир: пространство не выбрано, поле выбора отключено.
        is_personal_tournament: yup.boolean().default(false),
        // Пользователи и их роли. В тело запроса создания не попадают,
        // назначаются отдельными запросами к /tournaments/{id}/roles.
        staff_roles: yup
            .array()
            .of(
                yup.object({
                    user_id: yup.number().required(),
                    role_type: yup
                        .mixed<"ORGANIZER" | "MODERATOR">()
                        .oneOf(["ORGANIZER", "MODERATOR"])
                        .nullable()
                        .default(null),
                    username: yup.string().required(),
                    name: yup.string().nullable(),
                    surname: yup.string().nullable(),
                    photo_url: yup.string().nullable(),
                }),
            )
            .default([]),
        name: yup
            .string()
            .min(2, "Минимум 2 символа")
            .max(50, "Не больше 50 символов")
            .required("Введите имя"),
        participants_number: yup
            .number()
            .positive("Введите положительное число")
            .min(3, "Минимальное число участников - 3")
            .typeError("Введите число")
            .nullable(),

        min_age: yup
            .number()
            .positive("Введите положительное число")
            .nullable()
            .required("Введите возраст")
            .typeError("Введите число"),

        should_limit_participants: yup.boolean(),
        platforms: yup
            .array()
            .of(yup.number())
            .min(1, "Выберите хотя бы одну платформу")
            .required("Выберите платформу"),
        registration_type: yup
            .string()
            .oneOf([REGISTRATION_TYPES.MANUAL, REGISTRATION_TYPES.REGISTRATION])
            .required("Регистрация обязательна"),
        teams_used: yup.boolean(),
        stages: yup.array().of(stagesSchema),
        registration_dates: yup
            .array()
            .of(
                yup
                    .mixed<Dayjs>()
                    .test(
                        "dayjs",
                        "Выбрана некорректная дата",
                        function validate(value) {
                            if (!value) {
                                return true;
                            }
                            return dayjs.isDayjs(value);
                        },
                    )
                    .required("Укажите дату"),
            )
            .length(2)
            .required("Укажите даты")
            .test(
                "registration-not-in-past",
                "Дата начала регистрации не может быть раньше текущего времени",
                (value) => {
                    const start = value?.[0];
                    if (!start) {
                        return true;
                    }
                    return !start.isBefore(dayjs().startOf("minute"));
                },
            )
            .test(
                "registration-dates-order",
                "Дата окончания регистрации не может быть раньше даты начала",
                (value) => {
                    const [start, end] = value ?? [];
                    if (!start || !end) {
                        return true;
                    }
                    return !end.isBefore(start);
                },
            ),
        tournament_dates: yup
            .array()
            .of(
                yup
                    .mixed<Dayjs>()
                    .test(
                        "dayjs",
                        "Выбрана некорректная дата",
                        function validate(value) {
                            if (!value) {
                                return true;
                            }
                            return dayjs.isDayjs(value);
                        },
                    )
                    .required("Укажите дату"),
            )
            .length(2)
            .required("Укажите даты")
            .test(
                "tournament-after-registration",
                "Дата начала турнира не может быть раньше окончания регистрации",
                function validate(value) {
                    const start = value?.[0];
                    // this.parent — объект формы целиком.
                    const registrationEnd = this.parent.registration_dates?.[1];
                    if (!start || !registrationEnd) {
                        return true;
                    }
                    return !start.isBefore(registrationEnd);
                },
            )
            .test(
                "tournament-dates-order",
                "Дата окончания турнира не может быть раньше даты начала",
                (value) => {
                    const [start, end] = value ?? [];
                    if (!start || !end) {
                        return true;
                    }
                    return !end.isBefore(start);
                },
            ),
    })
    .required();

export type TournamentSchema = yup.InferType<typeof tournamentSchema>;
export type DoubleEliminationStageSchema = yup.InferType<
    typeof doubleEliminationStageSchema
>;
export type SwissStageSchema = yup.InferType<typeof swissStageSchema>;
export type StageSchema = yup.InferType<typeof stagesSchema>;
