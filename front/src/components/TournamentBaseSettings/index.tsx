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
import { getStaticImage } from "@/shared/lib/getStaticImage";
import { TournamentRolesSelect } from "@/components/TournamentRolesSelect";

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

    const isPersonalTournament = useWatch({
        name: "is_personal_tournament",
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
                <Flex
                    align={"center"}
                    gap={8}
                    className={s.selectedSpace}
                >
                    <Avatar
                        size={24}
                        src={
                            option.avatar
                                ? getStaticImage(option.avatar.object_key)
                                : undefined
                        }
                    >
                        {!option.avatar ? "🤝" : null}
                    </Avatar>
                    <span className={s.selectedSpaceTitle}>
                        {option.title}
                    </span>
                    <span className={s.selectedSpaceKind}>
                        Пространство
                    </span>
                </Flex>
            ),
        }));
    }, [communities]);

    const communitiesById = useMemo(() => {
        return new Map(
            (communities?.payload ?? []).map((option) => [option.id, option]),
        );
    }, [communities]);

    const currentUserIds = useMemo(
        () => (user?.id ? [user.id] : []),
        [user?.id],
    );

    const textAlert = `На текущем уровне подписки максимальное количество участников турнира - ${availableAmountOfParticipants === Infinity ? "неограничено" : availableAmountOfParticipants}`;

    return (
        <div>
            {/* Один столбец: вертикальные отступы задают только Form.Item,
                поэтому они одинаковые у всех полей. */}
            <Row>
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
                                        min={1}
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
                        render={({ field, fieldState }) => (
                            <Form.Item
                                layout={"vertical"}
                                label="Пространство турнира"
                                validateStatus={
                                    fieldState.error ? "error" : ""
                                }
                            >
                                <Select
                                    {...field}
                                    style={{ width: "100%" }}
                                    size={"large"}
                                    options={options}
                                    placeholder={"Выберите пространство"}
                                    allowClear={true}
                                    disabled={isPersonalTournament}
                                    optionRender={(option) => {
                                        const community = communitiesById.get(
                                            option.value as string,
                                        );
                                        if (!community) {
                                            return option.label;
                                        }
                                        return (
                                            <List>
                                                <List.Item>
                                                    <List.Item.Meta
                                                        avatar={
                                                            <Avatar
                                                                src={
                                                                    community.avatar
                                                                        ? getStaticImage(
                                                                              community
                                                                                  .avatar
                                                                                  .object_key,
                                                                          )
                                                                        : undefined
                                                                }
                                                            >
                                                                {!community.avatar
                                                                    ? "🤝"
                                                                    : null}
                                                            </Avatar>
                                                        }
                                                        title={
                                                            community.title
                                                        }
                                                        description={
                                                            "Пространство"
                                                        }
                                                    />
                                                </List.Item>
                                            </List>
                                        );
                                    }}
                                    onChange={(value) => {
                                        field.onChange(value);
                                        form.clearErrors("community_id");
                                    }}
                                />
                                <Controller
                                    control={control}
                                    name="is_personal_tournament"
                                    render={({ field: personalField }) => (
                                        <Flex
                                            align={"center"}
                                            gap={8}
                                            style={{ marginTop: 8 }}
                                        >
                                            <Switch
                                                checked={!!personalField.value}
                                                onChange={(checked) => {
                                                    personalField.onChange(
                                                        checked,
                                                    );
                                                    if (checked) {
                                                        form.setValue(
                                                            "community_id",
                                                            undefined,
                                                        );
                                                        form.clearErrors(
                                                            "community_id",
                                                        );
                                                    }
                                                }}
                                            />
                                            <span>Личный турнир</span>
                                        </Flex>
                                    )}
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
                <Col xs={24}>
                    <Controller
                        control={control}
                        name="staff_roles"
                        render={({ field }) => (
                            <Form.Item layout={"vertical"} label="Роли">
                                <TournamentRolesSelect
                                    {...field}
                                    excludeUserIds={currentUserIds}
                                />
                            </Form.Item>
                        )}
                    />
                </Col>
            </Row>
        </div>
    );
};
