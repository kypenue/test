import { Col, DatePicker, Form, Row } from "antd";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { TournamentSchema } from "@/shared/validation/tournamentSchema";
import { getFormStatus } from "@/shared/lib/getFormStatus";
import { useEffect, useState } from "react";
import dayjs, { Dayjs } from "dayjs";

type PickerSide = "start" | "end";
type RangeValue = [Dayjs | null, Dayjs | null] | null;

/**
 * Определяет, по какому полю RangePicker кликнули/сфокусировались:
 * 0 — начало диапазона, 1 — конец.
 */
const getPickerSide = (target: EventTarget | null): PickerSide => {
    const element = target as HTMLElement | null;
    const input = element?.closest?.(".ant-picker-input");
    if (!input) {
        return "start";
    }

    const inputs = Array.from(
        input.parentElement?.querySelectorAll(".ant-picker-input") ?? [],
    );
    return inputs.indexOf(input) === 1 ? "end" : "start";
};

/**
 * Возвращает время, которое нельзя выбрать: до min и после max.
 * Если выбран другой день, ограничение задаёт только disabledDate.
 */
const getDisabledTimeBetween = (
    current: Dayjs | null,
    min: Dayjs,
    max?: Dayjs,
) => {
    if (!current) {
        return {};
    }

    const isMinDay = current.isSame(min, "day");
    const isMaxDay = Boolean(max && current.isSame(max, "day"));
    if (!isMinDay && !isMaxDay) {
        return {};
    }

    const minHour = isMinDay ? min.hour() : 0;
    const maxHour = isMaxDay && max ? max.hour() : 23;

    return {
        disabledHours: () =>
            Array.from({ length: 24 }, (_, index) => index).filter(
                (hour) => hour < minHour || hour > maxHour,
            ),
        disabledMinutes: (hour: number) => {
            const disabled: number[] = [];
            if (isMinDay && hour === minHour) {
                for (let minute = 0; minute < min.minute(); minute += 1) {
                    disabled.push(minute);
                }
            }
            if (isMaxDay && max && hour === maxHour) {
                for (let minute = max.minute() + 1; minute < 60; minute += 1) {
                    disabled.push(minute);
                }
            }
            return disabled;
        },
        disabledSeconds: (hour: number, minute: number) => {
            const disabled: number[] = [];
            if (isMinDay && hour === minHour && minute === min.minute()) {
                for (let second = 0; second < min.second(); second += 1) {
                    disabled.push(second);
                }
            }
            if (
                isMaxDay &&
                max &&
                hour === maxHour &&
                minute === max.minute()
            ) {
                for (let second = max.second() + 1; second < 60; second += 1) {
                    disabled.push(second);
                }
            }
            return disabled;
        },
    };
};

const isDateDisabled = (current: Dayjs | null, min: Dayjs, max?: Dayjs) => {
    if (!current) {
        return false;
    }
    if (current.isBefore(min, "day")) {
        return true;
    }
    if (max && current.isAfter(max, "day")) {
        return true;
    }
    return false;
};

export const TournamentDatesSettings = () => {
    const { control, trigger } = useFormContext<TournamentSchema>();
    const registrationDates = useWatch({
        control,
        name: "registration_dates",
    }) as Dayjs[] | undefined;
    const tournamentDates = useWatch({
        control,
        name: "tournament_dates",
    }) as Dayjs[] | undefined;

    // Частичный выбор (только начало) не попадает в форму, поэтому
    // запоминаем его отдельно, чтобы ограничить вторую половину диапазона.
    const [registrationPick, setRegistrationPick] = useState<RangeValue>(null);
    const [registrationSide, setRegistrationSide] =
        useState<PickerSide | null>(null);
    const [tournamentPick, setTournamentPick] = useState<RangeValue>(null);
    const [tournamentSide, setTournamentSide] =
        useState<PickerSide | null>(null);

    // Регистрация не может начаться в прошлом, а турнир — раньше, чем
    // закончится регистрация. Ограничения продублированы в yup-схеме,
    // чтобы ошибку нельзя было обойти вводом с клавиатуры.
    const now = dayjs();
    const registrationStart = registrationDates?.[0] as Dayjs | undefined;
    const registrationEnd = registrationDates?.[1] as Dayjs | undefined;
    const tournamentMinDate = registrationEnd ?? now;

    const registrationRange =
        registrationPick ??
        ([registrationStart ?? null, registrationEnd ?? null] as RangeValue);
    const effectiveRegistrationStart = registrationRange?.[0] ?? undefined;
    const effectiveRegistrationEnd = registrationRange?.[1] ?? undefined;

    const tournamentRange =
        tournamentPick ??
        ([
            (tournamentDates?.[0] as Dayjs | undefined) ?? null,
            (tournamentDates?.[1] as Dayjs | undefined) ?? null,
        ] as RangeValue);
    const effectiveTournamentStart = tournamentRange?.[0] ?? undefined;
    const effectiveTournamentEnd = tournamentRange?.[1] ?? undefined;

    const registrationMin =
        registrationSide === "end" &&
        effectiveRegistrationStart &&
        effectiveRegistrationStart.isAfter(now)
            ? effectiveRegistrationStart
            : now;
    const registrationMax =
        registrationSide === "start" ? effectiveRegistrationEnd : undefined;

    const tournamentMin =
        tournamentSide === "end" &&
        effectiveTournamentStart &&
        effectiveTournamentStart.isAfter(tournamentMinDate)
            ? effectiveTournamentStart
            : tournamentMinDate;
    const tournamentMax =
        tournamentSide === "start" ? effectiveTournamentEnd : undefined;

    useEffect(() => {
        if (registrationDates) {
            trigger("registration_dates");
            // Турнир не может начаться раньше нового окончания регистрации.
            if (tournamentDates) {
                trigger("tournament_dates");
            }
        }
    }, [registrationDates]);

    useEffect(() => {
        if (tournamentDates) {
            trigger("tournament_dates");
        }
    }, [tournamentDates]);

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
                            <div
                                onFocusCapture={(event) =>
                                    setRegistrationSide(
                                        getPickerSide(event.target),
                                    )
                                }
                                onClickCapture={(event) =>
                                    setRegistrationSide(
                                        getPickerSide(event.target),
                                    )
                                }
                            >
                                <DatePicker.RangePicker
                                    showTime
                                    needConfirm={false}
                                    size={"large"}
                                    style={{ width: "100%" }}
                                    {...field}
                                    value={
                                        field.value
                                            ? [field.value[0], field.value[1]]
                                            : null
                                    }
                                    format={"D MMMM YYYY HH:mm:ss"}
                                    onCalendarChange={(
                                        dates,
                                        _dateStrings,
                                        info,
                                    ) => {
                                        setRegistrationPick(
                                            dates as RangeValue,
                                        );
                                        setRegistrationSide(
                                            info.range === "start"
                                                ? "end"
                                                : null,
                                        );
                                    }}
                                    onOpenChange={(open) => {
                                        if (!open) {
                                            setRegistrationPick(null);
                                            setRegistrationSide(null);
                                        }
                                    }}
                                    disabledDate={(current) =>
                                        isDateDisabled(
                                            current,
                                            registrationMin,
                                            registrationMax,
                                        )
                                    }
                                    disabledTime={(current) =>
                                        getDisabledTimeBetween(
                                            current,
                                            registrationMin,
                                            registrationMax,
                                        )
                                    }
                                />
                            </div>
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
                            <div
                                onFocusCapture={(event) =>
                                    setTournamentSide(
                                        getPickerSide(event.target),
                                    )
                                }
                                onClickCapture={(event) =>
                                    setTournamentSide(
                                        getPickerSide(event.target),
                                    )
                                }
                            >
                                <DatePicker.RangePicker
                                    showTime
                                    size={"large"}
                                    needConfirm={false}
                                    style={{ width: "100%" }}
                                    {...field}
                                    value={
                                        field.value
                                            ? [field.value[0], field.value[1]]
                                            : null
                                    }
                                    format={"D MMMM YYYY HH:mm:ss"}
                                    onCalendarChange={(
                                        dates,
                                        _dateStrings,
                                        info,
                                    ) => {
                                        setTournamentPick(dates as RangeValue);
                                        setTournamentSide(
                                            info.range === "start"
                                                ? "end"
                                                : null,
                                        );
                                    }}
                                    onOpenChange={(open) => {
                                        if (!open) {
                                            setTournamentPick(null);
                                            setTournamentSide(null);
                                        }
                                    }}
                                    disabledDate={(current) =>
                                        isDateDisabled(
                                            current,
                                            tournamentMin,
                                            tournamentMax,
                                        )
                                    }
                                    disabledTime={(current) =>
                                        getDisabledTimeBetween(
                                            current,
                                            tournamentMin,
                                            tournamentMax,
                                        )
                                    }
                                />
                            </div>
                        </Form.Item>
                    )}
                />
            </Col>
        </Row>
    );
};
