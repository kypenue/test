import { Col, DatePicker, Form, Row } from "antd";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { TournamentSchema } from "@/shared/validation/tournamentSchema";
import { getFormStatus } from "@/shared/lib/getFormStatus";
import { useEffect } from "react";
import dayjs, { Dayjs } from "dayjs";

/**
 * Время, раньше которого нельзя выбрать дату в календаре.
 * Возвращает пустой объект, если выбран другой день — тогда ограничение
 * задаёт только disabledDate.
 */
const getDisabledTime = (current: Dayjs | null, min: Dayjs) => {
    if (!current || !current.isSame(min, "day")) {
        return {};
    }

    return {
        disabledHours: () =>
            Array.from({ length: min.hour() }, (_, index) => index),
        disabledMinutes: (hour: number) =>
            hour === min.hour()
                ? Array.from(
                      { length: min.minute() },
                      (_, index) => index,
                  )
                : [],
        disabledSeconds: (hour: number, minute: number) =>
            hour === min.hour() && minute === min.minute()
                ? Array.from(
                      { length: min.second() },
                      (_, index) => index,
                  )
                : [],
    };
};

export const TournamentDatesSettings = () => {
    const { control, trigger } = useFormContext<TournamentSchema>();
    const { registration_dates, tournament_dates } =
        useWatch<TournamentSchema>();

    // Регистрация не может начаться в прошлом, а турнир — раньше, чем
    // закончится регистрация. Ограничения продублированы в yup-схеме,
    // чтобы ошибку нельзя было обойти вводом с клавиатуры.
    const now = dayjs();
    const registrationEnd = registration_dates?.[1] as Dayjs | undefined;
    const tournamentMinDate = registrationEnd ?? now;

    useEffect(() => {
        if (registration_dates) {
            trigger("registration_dates");
            // Турнир не может начаться раньше нового окончания регистрации.
            if (tournament_dates) {
                trigger("tournament_dates");
            }
        }
    }, [registration_dates]);

    useEffect(() => {
        if (tournament_dates) {
            trigger("tournament_dates");
        }
    }, [tournament_dates]);

    return (
        <Row gutter={[16, 16]}>
            <Col xs={24}>
                <Controller
                    control={control}
                    name={"registration_dates"}
                    render={({ field, fieldState }) => (
                        <Form.Item
                            label={"Даты регистрации"}
                            layout={"vertical"}
                            validateStatus={getFormStatus(
                                fieldState?.error?.message,
                            )}
                            help={fieldState?.error?.message}
                        >
                            <DatePicker.RangePicker
                                showTime
                                needConfirm={false}
                                size={"large"}
                                {...field}
                                value={
                                    field.value
                                        ? [field.value[0], field.value[1]]
                                        : null
                                }
                                format={"D MMMM YYYY HH:mm:ss"}
                                disabledDate={(current) =>
                                    Boolean(
                                        current &&
                                            current.isBefore(
                                                now,
                                                "day",
                                            ),
                                    )
                                }
                                disabledTime={(current) =>
                                    getDisabledTime(current, now)
                                }
                            />
                        </Form.Item>
                    )}
                />
            </Col>
            <Col xs={24}>
                <Controller
                    control={control}
                    name={"tournament_dates"}
                    render={({ field, fieldState }) => (
                        <Form.Item
                            label={"Даты проведения турнира"}
                            layout={"vertical"}
                            validateStatus={getFormStatus(
                                fieldState?.error?.message,
                            )}
                            help={fieldState?.error?.message}
                        >
                            <DatePicker.RangePicker
                                showTime
                                size={"large"}
                                needConfirm={false}
                                {...field}
                                value={
                                    field.value
                                        ? [field.value[0], field.value[1]]
                                        : null
                                }
                                format={"D MMMM YYYY HH:mm:ss"}
                                disabledDate={(current) =>
                                    Boolean(
                                        current &&
                                            current.isBefore(
                                                tournamentMinDate,
                                                "day",
                                            ),
                                    )
                                }
                                disabledTime={(current) =>
                                    getDisabledTime(
                                        current,
                                        tournamentMinDate,
                                    )
                                }
                            />
                        </Form.Item>
                    )}
                />
            </Col>
        </Row>
    );
};
