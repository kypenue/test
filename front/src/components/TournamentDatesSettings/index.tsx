import { Col, DatePicker, Form, Row } from "antd";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { TournamentSchema } from "@/shared/validation/tournamentSchema";
import { getFormStatus } from "@/shared/lib/getFormStatus";
import dayjs, { Dayjs } from "dayjs";

/**
 * Даты проведения турнира для шага «Общие настройки».
 *
 * Только даты, без времени. Конечную дату не автозаполняем: её нужно выбрать
 * отдельно, при этом выбрать день раньше начальной даты нельзя.
 */
export const TournamentDatesSettings = () => {
    const { control, setValue } = useFormContext<TournamentSchema>();

    const startDate = useWatch({
        control,
        name: "tournament_start_date",
    });
    const endDate = useWatch({
        control,
        name: "tournament_end_date",
    });

    const today = dayjs().startOf("day");
    const start = startDate as Dayjs | undefined;
    const end = endDate as Dayjs | undefined;

    return (
        <Form.Item
            label={"Даты проведения турнира"}
            layout={"vertical"}
            style={{ marginBottom: 0 }}
        >
            <Row gutter={16}>
                <Col xs={24} md={12}>
                    <Controller
                        control={control}
                        name={"tournament_start_date"}
                        render={({ field, fieldState }) => (
                            <Form.Item
                                validateStatus={getFormStatus(
                                    fieldState.error?.message,
                                )}
                                help={fieldState.error?.message}
                                style={{ marginBottom: 16 }}
                            >
                                <DatePicker
                                    size={"large"}
                                    style={{ width: "100%" }}
                                    format={"DD.MM.YYYY"}
                                    placeholder={"Начальная дата"}
                                    allowClear
                                    value={field.value ?? null}
                                    disabledDate={(current) =>
                                        current
                                            ? current.isBefore(today, "day")
                                            : false
                                    }
                                    onChange={(date) => {
                                        field.onChange(date ?? undefined);
                                        // Если конец оказался раньше нового
                                        // начала — сбрасываем его, чтобы
                                        // пользователь выбрал дату заново.
                                        if (
                                            date &&
                                            end &&
                                            end.isBefore(date, "day")
                                        ) {
                                            setValue(
                                                "tournament_end_date",
                                                undefined as unknown as Dayjs,
                                                {
                                                    shouldDirty: true,
                                                    shouldValidate: true,
                                                },
                                            );
                                        }
                                    }}
                                />
                            </Form.Item>
                        )}
                    />
                </Col>
                <Col xs={24} md={12}>
                    <Controller
                        control={control}
                        name={"tournament_end_date"}
                        render={({ field, fieldState }) => (
                            <Form.Item
                                validateStatus={getFormStatus(
                                    fieldState.error?.message,
                                )}
                                help={fieldState.error?.message}
                                style={{ marginBottom: 16 }}
                            >
                                <DatePicker
                                    size={"large"}
                                    style={{ width: "100%" }}
                                    format={"DD.MM.YYYY"}
                                    placeholder={"Конечная дата"}
                                    allowClear
                                    value={field.value ?? null}
                                    disabledDate={(current) => {
                                        if (!current) {
                                            return false;
                                        }
                                        const minDate = start ?? today;
                                        return current.isBefore(
                                            minDate,
                                            "day",
                                        );
                                    }}
                                    onChange={(date) =>
                                        field.onChange(date ?? undefined)
                                    }
                                />
                            </Form.Item>
                        )}
                    />
                </Col>
            </Row>
        </Form.Item>
    );
};
