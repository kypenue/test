import { Controller, useFormContext, useWatch } from "react-hook-form";
import {
    Avatar,
    Col,
    Flex,
    Form,
    Input,
    List,
    Radio,
    Row,
    Select,
    Switch,
} from "antd";
import { useGetPlatformsQuery } from "@/services/Games/games";
import { TournamentSchema } from "@/shared/validation/tournamentSchema";
import { TeamOutlined, TrophyOutlined } from "@ant-design/icons";
import { selectEntityAdapter } from "@/shared/lib/selectEntityAdapter";
import s from "./style.module.scss";
import { REGISTRATION_TYPES } from "@/shared/constants/tournament";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useGetCommunitiesQuery } from "@/services/Communities/community";
import { useEffect, useMemo } from "react";
import { useSubscriptionLevel } from "@/shared/hooks/useSubscriptionLevel";
import { useAvailableTournamentCreationOptions } from "@/shared/hooks/useAvailableTournamentCreationOptions";
import { getDeclinations } from "@/shared/lib/getDiclinations";
import { getFormStatus } from "@/shared/lib/getFormStatus";
import { TournamentStaffSelect } from "@/components/TournamentStaffSelect";

export const TournamentBaseSettings = () => {
    const { control } = useFormContext<TournamentSchema>();

    const { currentData: user } = useGetCurrentUserQuery();

    const { currentData: communities } = useGetCommunitiesQuery(
        {
            creator_id: user?.id,
        },
        { skip: !user?.id },
    );

    const { data: platforms, isLoading: isLoadingPlatforms } =
        useGetPlatformsQuery();

    const { isUnlimitedParticipantsAvailable, availableAmountOfParticipants } =
        useAvailableTournamentCreationOptions();

    const platformOptions = selectEntityAdapter(platforms ?? []);

    const isUnlimitedAmountOfParticipants = !useWatch({
        name: "should_limit_participants",
    });

    const form = useFormContext();

    useEffect(() => {
        form.setValue("should_limit_participants", true, {
            shouldValidate: true,
        });
        form.setValue("participants_number", null, {
            shouldValidate: true,
        });
    }, [isUnlimitedParticipantsAvailable]);

    const options = useMemo(() => {
        return (communities?.payload ?? []).map((option) => ({
            value: option.id,
            label: (
                <List>
                    <List.Item>
                        <List.Item.Meta
                            avatar={<Avatar>🤝</Avatar>}
                            title={`${option.title}`}
                            description={"Пространство"}
                        />
                    </List.Item>
                </List>
            ),
        }));
    }, [communities]);

    const currentUserIds = useMemo(
        () => (user?.id ? [user.id] : []),
        [user?.id],
    );

    const textAlert = `На текущем уровне подписки максимальное количество участников турнира - ${availableAmountOfParticipants === Infinity ? "неограничено" : availableAmountOfParticipants}`;

    return (
        <div>
            <Row gutter={[16, 16]}>
                <Col xs={24}>
                    <Controller
                        control={control}
                        name={"name"}
                        render={({ field, fieldState }) => (
                            <Form.Item
                                label={"Название"}
                                layout={"vertical"}
                                validateStatus={getFormStatus(
                                    fieldState?.error?.message,
                                )}
                                help={fieldState?.error?.message}
                            >
                                <Input
                                    prefix={<TrophyOutlined />}
                                    placeholder="Название вашего турнира"
                                    size={"large"}
                                    {...field}
                                />
                            </Form.Item>
                        )}
                    />
                    <Controller
                        control={control}
                        rules={{ max: availableAmountOfParticipants }}
                        name={"participants_number"}
                        render={({ field, fieldState }) => (
                            <>
                                <Form.Item
                                    label={"Количество участников"}
                                    layout={"vertical"}
                                    extra={
                                        availableAmountOfParticipants !==
                                            Infinity && textAlert
                                    }
                                    validateStatus={getFormStatus(
                                        fieldState?.error?.message,
                                    )}
                                    help={fieldState?.error?.message}
                                >
                                    {/*
// @ts-ignore null is not appropriate value for input  */}
                                    <Input
                                        prefix={<TeamOutlined />}
                                        placeholder="Введите число"
                                        size={"large"}
                                        disabled={
                                            isUnlimitedAmountOfParticipants
                                        }
                                        type={"number"}
                                        max={availableAmountOfParticipants}
                                        min={3}
                                        style={{
                                            marginBottom:
                                                availableAmountOfParticipants ===
                                                Infinity
                                                    ? 12
                                                    : 0,
                                        }}
                                        {...field}
                                    />
                                    {isUnlimitedParticipantsAvailable && (
                                        <Controller
                                            control={control}
                                            name={"should_limit_participants"}
                                            render={({ field }) => (
                                                <Flex gap={8} align={"center"}>
                                                    <Switch
                                                        {...field}
                                                        disabled={
                                                            !isUnlimitedParticipantsAvailable
                                                        }
                                                        checked={!field.value}
                                                        onChange={(e) => {
                                                            e &&
                                                                form.clearErrors(
                                                                    "participants_number",
                                                                );
                                                            field.onChange(!e);
                                                        }}
                                                    />
                                                    Неограниченное количество
                                                    участников
                                                </Flex>
                                            )}
                                        />
                                    )}
                                </Form.Item>
                            </>
                        )}
                    />
                    <Controller
                        control={control}
                        name={"min_age"}
                        render={({ field, fieldState }) => (
                            <>
                                <Form.Item
                                    label={"Минимальный возраст участников"}
                                    layout={"vertical"}
                                    validateStatus={getFormStatus(
                                        fieldState?.error?.message,
                                    )}
                                    help={fieldState?.error?.message}
                                >
                                    <Input
                                        prefix={<TeamOutlined />}
                                        placeholder="Введите возраст"
                                        size={"large"}
                                        type={"number"}
                                        {...field}
                                    />
                                </Form.Item>
                            </>
                        )}
                    />

                    <Controller
                        control={control}
                        name={"platforms"}
                        render={({ field, fieldState }) => (
                            <Form.Item
                                label={"Список платформ"}
                                layout={"vertical"}
                                validateStatus={getFormStatus(
                                    fieldState?.error?.message,
                                )}
                                help={fieldState?.error?.message}
                            >
                                <Select
                                    style={{ minWidth: 200 }}
                                    loading={isLoadingPlatforms}
                                    size={"large"}
                                    placeholder={
                                        "Выберите доступные для игры платформы"
                                    }
                                    options={platformOptions}
                                    mode={"multiple"}
                                    {...field}
                                />
                            </Form.Item>
                        )}
                    />
                </Col>
                <Col xs={24}>
                    <Controller
                        control={control}
                        name="community_id"
                        render={({ field }) => (
                            <Form.Item
                                layout={"vertical"}
                                label="Пространство турнира"
                                extra="Если турнир личный, оставьте поле пустым. Создатель турнира уже имеет полный доступ."
                            >
                                <Select
                                    {...field}
                                    style={{ height: "70px" }}
                                    size={"large"}
                                    options={options}
                                    placeholder={"Личный турнир (без пространства)"}
                                    allowClear={true}
                                />
                            </Form.Item>
                        )}
                    />
                </Col>
                <Col xs={24}>
                    <Controller
                        control={control}
                        name="organizer_ids"
                        render={({ field }) => (
                            <Form.Item
                                layout={"vertical"}
                                label="Организаторы"
                                extra="Пользователи, которые смогут управлять турниром и назначать роли."
                            >
                                <TournamentStaffSelect
                                    {...field}
                                    excludeUserIds={currentUserIds}
                                    placeholder={
                                        "Начните вводить никнейм или email"
                                    }
                                />
                            </Form.Item>
                        )}
                    />
                </Col>
                <Col xs={24}>
                    <Controller
                        control={control}
                        name="moderator_ids"
                        render={({ field }) => (
                            <Form.Item
                                layout={"vertical"}
                                label="Модераторы"
                                extra="Пользователи, которые смогут помогать с проведением турнира."
                            >
                                <TournamentStaffSelect
                                    {...field}
                                    excludeUserIds={currentUserIds}
                                    placeholder={
                                        "Начните вводить никнейм или email"
                                    }
                                />
                            </Form.Item>
                        )}
                    />
                </Col>

                <Col xs={24}>
                    <Controller
                        control={control}
                        name="registration_type"
                        render={({ field, fieldState }) => (
                            <Form.Item
                                layout={"vertical"}
                                label="Регистрация"
                                validateStatus={getFormStatus(
                                    fieldState?.error?.message,
                                )}
                                help={fieldState?.error?.message}
                            >
                                <Radio.Group
                                    optionType="button"
                                    buttonStyle="solid"
                                    size={"large"}
                                    {...field}
                                >
                                    <Radio
                                        className={s.radio}
                                        disabled={true}
                                        value={REGISTRATION_TYPES.MANUAL}
                                    >
                                        <p className={s.optionText}>
                                            Вручную {"\n"}
                                        </p>
                                        <span className={s.optionSubText}>
                                            загрузить список
                                        </span>
                                    </Radio>
                                    <Radio
                                        className={s.radio}
                                        value={REGISTRATION_TYPES.REGISTRATION}
                                    >
                                        <p className={s.optionText}>
                                            Автоматически {"\n"}
                                        </p>
                                        <span className={s.optionSubText}>
                                            открытая регистрация
                                        </span>
                                    </Radio>
                                </Radio.Group>
                            </Form.Item>
                        )}
                    />
                </Col>
                <Col xs={24}>
                    <Controller
                        control={control}
                        name="teams_used"
                        render={({ field, fieldState }) => (
                            <Form.Item
                                layout={"vertical"}
                                label="Команды / персонажи"
                                validateStatus={getFormStatus(
                                    fieldState?.error?.message,
                                )}
                                help={fieldState?.error?.message}
                            >
                                <Switch {...field} checked={field.value} />{" "}
                                Добавить закрепление команд за участниками
                            </Form.Item>
                        )}
                    />
                </Col>
            </Row>
        </div>
    );
};
