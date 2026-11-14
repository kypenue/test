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
    const { control, formState, setValue } = useFormContext<TournamentSchema>();

    const pickRef = useRef<RangeValue>(null);
    // Сторону (начало/конец) запоминаем только для ручного завершения
    // диапазона: время конца больше не ограничиваем временем начала.
    const sideRef = useRef<PickerSide>("start");
    // После ручного завершения диапазона RangePicker может прислать свой
    // onChange с «новым началом» — его нужно проигнорировать.
    const suppressNextChangeRef = useRef(false);

    const resetPick = () => {
        pickRef.current = null;
        sideRef.current = "start";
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
            // Конец не подрезаем: если он раньше начала, пользователь
            // увидит ошибку валидации, а не молча изменённое значение.
            suppressNextChangeRef.current = true;
            setValue(name, [pendingStart, first] as never, {
                shouldDirty: true,
                shouldValidate: true,
            });
            resetPick();
            return;
        }

        // Выбираем начало: запоминаем его до выбора конца.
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
