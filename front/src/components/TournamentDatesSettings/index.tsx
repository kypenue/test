import { Col, DatePicker, Form, Row } from "antd";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { TournamentSchema } from "@/shared/validation/tournamentSchema";
import { getFormStatus } from "@/shared/lib/getFormStatus";
import { useRef, useState } from "react";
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
    const { control, formState, setValue } = useFormContext<TournamentSchema>();
    const value = useWatch({ control, name }) as Dayjs[] | undefined;

    const [pick, setPick] = useState<RangeValue>(null);
    const pickRef = useRef<RangeValue>(null);
    const [side, setSide] = useState<PickerSide>("start");
    const sideRef = useRef<PickerSide>("start");
    // После ручного завершения диапазона RangePicker может прислать свой
    // onChange с «новым началом» — его нужно проигнорировать.
    const suppressNextChangeRef = useRef(false);

    const changeSide = (nextSide: PickerSide) => {
        sideRef.current = nextSide;
        setSide(nextSide);
    };

    const start =
        pick?.[0] ?? ((value?.[0] as Dayjs | undefined) || undefined);
    const end = pick?.[1] ?? ((value?.[1] as Dayjs | undefined) || undefined);

    // Конец диапазона должен быть минимум на минуту позже начала: ровно
    // то же время выбирать нельзя, иначе RangePicker снова блокирует
    // выбор и получается диапазон «секунда в секунду».
    const minEnd = start ? start.add(1, "minute") : baseMin;
    const min = side === "end" ? minEnd : baseMin;
    // Пока выбирается начало, нельзя уйти дальше уже выбранного конца
    // (с тем же минутным запасом).
    const max =
        side === "start" && end ? end.subtract(1, "minute") : undefined;

    const resetPick = () => {
        pickRef.current = null;
        setPick(null);
        changeSide("start");
    };

    const handleCalendarChange = (
        dates: (Dayjs | null)[] | null,
        _dateStrings: unknown,
        info: { range?: PickerSide },
    ) => {
        suppressNextChangeRef.current = false;
        const [first, second] = dates ?? [];
        const pendingStart = pickRef.current?.[0] ?? undefined;

        if (!first) {
            resetPick();
            return;
        }

        // Полный диапазон: форму обновит сам RangePicker.
        if (second) {
            resetPick();
            return;
        }

        // Клик по концу диапазона. Из-за особенности RangePicker с временем
        // он может прийти как «новое начало», поэтому завершаем диапазон сами.
        if ((info.range === "end" || sideRef.current === "end") && pendingStart) {
            const minEnd = pendingStart.add(1, "minute");
            const nextEnd = first.isBefore(minEnd) ? minEnd : first;
            suppressNextChangeRef.current = true;
            setValue(name, [pendingStart, nextEnd] as never, {
                shouldDirty: true,
                shouldValidate: true,
            });
            resetPick();
            return;
        }

        // Выбираем начало: запоминаем его до выбора конца.
        const nextPick: RangeValue = [first, null];
        pickRef.current = nextPick;
        setPick(nextPick);
        changeSide("end");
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
                                    changeSide(getPickerSide(event.target));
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
                                    if (suppressNextChangeRef.current) {
                                        suppressNextChangeRef.current = false;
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
                                    isDateDisabled(current, min, max)
                                }
                                disabledTime={(current) =>
                                    getDisabledTimeBetween(current, min, max)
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
