import { Col, DatePicker, Form, Row } from "antd";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { TournamentSchema } from "@/shared/validation/tournamentSchema";
import { getFormStatus } from "@/shared/lib/getFormStatus";
import { useRef } from "react";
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

interface DateRangeFieldProps {
    name: "registration_dates" | "tournament_dates";
    label: string;
    /** Минимально допустимая дата, если пользователь выбирает начало. */
    baseMin: Dayjs;
}

/**
 * Одно поле диапазона дат с временем.
 *
 * Ant Design в режиме showTime + needConfirm={false} не переключает ввод на
 * «конец» после выбора начала: повторный клик по календарю снова меняет
 * начало. Поэтому диапазон завершается вручную по onCalendarChange, когда
 * активна сторона «конец». Так конец нельзя выбрать раньше начала, а начало
 * не «съедает» уже выбранный конец.
 */
const DateRangeField = ({ name, label, baseMin }: DateRangeFieldProps) => {
    const { control, formState, setValue, getValues } =
        useFormContext<TournamentSchema>();

    const pickRef = useRef<RangeValue>(null);
    // Сторону (начало/конец) запоминаем только для ручного завершения
    // диапазона: время конца больше не ограничиваем временем начала.
    const sideRef = useRef<PickerSide>("start");
    // RangePicker после ручной сборки диапазона присылает свой onChange
    // с внутренним (неверным) значением — его нужно один раз пропустить.
    const ignoreNextChangeRef = useRef(false);

    const resetPick = () => {
        pickRef.current = null;
        sideRef.current = "start";
    };

    const ignoreNextPickerChange = () => {
        ignoreNextChangeRef.current = true;
        // Если onChange так и не придёт, флаг не должен «съесть» следующее
        // настоящее изменение.
        window.setTimeout(() => {
            ignoreNextChangeRef.current = false;
        }, 150);
    };

    const handleCalendarChange = (
        dates: (Dayjs | null)[] | null,
        _dateStrings: unknown,
        info: { range?: PickerSide },
    ) => {
        const [first, second] = dates ?? [];
        const currentValue = getValues(name) as Dayjs[] | undefined;
        const pendingStart = pickRef.current?.[0] ?? undefined;
        const existingStart = currentValue?.[0] as Dayjs | undefined;
        const existingEnd = currentValue?.[1] as Dayjs | undefined;
        const effectiveStart = pendingStart ?? existingStart;

        if (!first) {
            resetPick();
            return;
        }

        // Дата, по которой реально кликнули. Если RangePicker считает, что
        // активен конец, она лежит во втором элементе; из-за его особенности
        // с временем клик по концу может прийти как «новое начало» (первый).
        const clickedDate =
            info.range === "end" ? (second ?? first) : first;

        // Меняем конец уже существующего диапазона. Собираем значение вручную,
        // иначе форма возвращала старую дату.
        if (sideRef.current === "end" && effectiveStart) {
            ignoreNextPickerChange();
            setValue(name, [effectiveStart, clickedDate] as never, {
                shouldDirty: true,
                shouldValidate: true,
            });
            resetPick();
            return;
        }

        // Меняем начало существующего диапазона: конец временно сохраняем.
        if (sideRef.current === "start" && existingEnd) {
            ignoreNextPickerChange();
            setValue(name, [clickedDate, existingEnd] as never, {
                shouldDirty: true,
                shouldValidate: true,
            });
            resetPick();
            return;
        }

        // Полный диапазон собрал сам RangePicker.
        if (second) {
            resetPick();
            return;
        }

        // Новый диапазон: запоминаем начало до выбора конца.
        pickRef.current = [first, null];
        sideRef.current = "end";
    };

    // Ошибку показываем только после попытки отправить форму: клик по полю
    // или по времени не должен сразу рисовать красную обводку.
    const error =
        formState.submitCount > 0
            ? (formState.errors[name]?.message as string | undefined)
            : undefined;

    return (
        <Col xs={24}>
            <Controller
                control={control}
                name={name}
                render={({ field }) => (
                    <Form.Item
                        label={label}
                        layout={"vertical"}
                        validateStatus={getFormStatus(error)}
                        help={error}
                    >
                        <div
                            onClickCapture={(event) => {
                                // Клики по календарю (портал) тоже всплывают
                                // сюда, но сторону меняет только само поле.
                                // Фокус не слушаем: RangePicker после выбора
                                // даты сам возвращает его в первое поле.
                                if (
                                    (event.target as HTMLElement)?.closest?.(
                                        ".ant-picker-input",
                                    )
                                ) {
                                    sideRef.current = getPickerSide(
                                        event.target,
                                    );
                                }
                            }}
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
                                onChange={(dates) => {
                                    if (ignoreNextChangeRef.current) {
                                        ignoreNextChangeRef.current = false;
                                        return;
                                    }
                                    const [start, end] = dates ?? [];
                                    // Частичный выбор не должен затирать
                                    // диапазон, который мы собрали вручную.
                                    if (dates && (!start || !end)) {
                                        return;
                                    }
                                    field.onChange(dates);
                                }}
                                onCalendarChange={handleCalendarChange}
                                onOpenChange={(open) => {
                                    if (!open) {
                                        resetPick();
                                    }
                                }}
                                disabledDate={(current) =>
                                    isDateDisabled(current, baseMin)
                                }
                                disabledTime={(current) =>
                                    getDisabledTimeBetween(current, baseMin)
                                }
                            />
                        </div>
                    </Form.Item>
                )}
            />
        </Col>
    );
};

export const TournamentDatesSettings = () => {
    const { control } = useFormContext<TournamentSchema>();
    const registrationDates = useWatch({
        control,
        name: "registration_dates",
    }) as Dayjs[] | undefined;

    const now = dayjs();
    const registrationEnd = registrationDates?.[1] as Dayjs | undefined;
    // Турнир не может начаться раньше, чем закончится регистрация.
    const tournamentBaseMin =
        registrationEnd && registrationEnd.isAfter(now)
            ? registrationEnd
            : now;

    return (
        <Row gutter={[16, 16]} justify={"center"}>
            <Col xs={24}>
                {/* Поля дат держим компактными и по центру, как в макете. */}
                <div
                    style={{
                        width: "100%",
                        maxWidth: 480,
                        margin: "0 auto",
                    }}
                >
                    <Row gutter={[16, 16]}>
                        <DateRangeField
                            name={"registration_dates"}
                            label={"Даты регистрации"}
                            baseMin={now}
                        />
                        <DateRangeField
                            name={"tournament_dates"}
                            label={"Даты проведения турнира"}
                            baseMin={tournamentBaseMin}
                        />
                    </Row>
                </div>
            </Col>
        </Row>
    );
};
