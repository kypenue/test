"use client";
import s from "../s/style.module.scss";
import { App, Button, Col, Form, Input, Layout, Modal, Row, Select, Typography } from "antd";
import { useGetCommunitiesQuery, useCreateCommunityMutation } from "@/services/Communities/community";
import { SpaceCard } from "@/components/SpaceCard";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import { useGetCurrentUserQuery } from "@/services/User/user";
import { useGetGamesQuery } from "@/services/Games/games";
import { SYSTEM_ROLES_MAP } from "@/shared/types/models/User";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDebounceValue } from "usehooks-ts";
import { SearchOutlined } from "@ant-design/icons";
import { PageHero } from "@/components/PageHero";

const SpacesPage = () => {
    const [search, setSearch] = useState("");
    const [debouncedSearch] = useDebounceValue(search, 400);
    const { currentData } = useGetCommunitiesQuery({
        search: debouncedSearch.trim() || undefined,
    });
    const { currentData: currentUser } = useGetCurrentUserQuery();
    const { data: games } = useGetGamesQuery();
    const { modal, message } = App.useApp();
    const router = useRouter();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [form] = Form.useForm();
    const [createCommunity, { isLoading: isCreating }] =
        useCreateCommunityMutation();

    // Создавать пространства могут две старшие роли сайта: администратор
    // и создатель турниров.
    const canCreateSpace =
        currentUser?.system_roles?.includes(SYSTEM_ROLES_MAP.ADMIN) ||
        currentUser?.system_roles?.includes(
            SYSTEM_ROLES_MAP.TOURNAMENT_CREATOR,
        ) ||
        false;

    const handleCreateSpaceClick = () => {
        if (!canCreateSpace) {
            modal.info({
                title: "Уведомление",
                content: (
                    <p>
                        Пространства сейчас проходят стадию закрытого
                        тестирования. Вы можете написать нам в{" "}
                        <a
                            style={{ color: "lightblue" }}
                            href={`https://t.me/cuply_bot`}
                            target={"_blank"}
                        >
                            Telegram
                        </a>
                        , если хотите присоединиться к тестированию раньше
                    </p>
                ),
            });
            return;
        }
        setIsCreateOpen(true);
    };

    const handleCreate = async () => {
        let values;
        try {
            values = await form.validateFields();
        } catch {
            return;
        }
        const title = values.title?.trim();
        if (!title) {
            return;
        }

        const res = await createCommunity({
            title,
            description: values.description?.trim() || undefined,
            game_ids: values.game_ids ?? [],
        });

        if ("data" in res && res.data) {
            message.success("Пространство создано");
            setIsCreateOpen(false);
            form.resetFields();
            router.push(`/space/${res.data.number ?? res.data.slug ?? res.data.id}`);
        }
        if ("error" in res && res.error) {
            getErrorMessage(res.error, message);
        }
    };

    return (
        <Layout.Content className={s.body}>
            <PageHero
                title="Пространства"
                subtitle="Объединяйте участников турниров в сообщества, проводите закрытые турниры и оставайтесь на связи со своей аудиторией"
                actions={
                    <Button
                        type={"primary"}
                        onClick={handleCreateSpaceClick}
                        size={"large"}
                    >
                        Создать пространство
                    </Button>
                }
            >
                <Input
                    allowClear
                    placeholder="Название пространства"
                    size="large"
                    variant="filled"
                    suffix={<SearchOutlined />}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </PageHero>
            <Row style={{ width: "100%", paddingTop: "3vh" }} gutter={[0, 16]}>
                <Col span={24}>
                    <Typography.Title level={4}>
                        Активные пространства
                    </Typography.Title>
                </Col>
                <Row gutter={[16, 16]}>
                    {currentData?.payload?.map((item) => (
                        <Col
                            key={item.id}
                            xs={24}
                            sm={12}
                            md={8}
                            lg={6}
                        >
                            <SpaceCard
                                id={item.number ?? item.slug ?? item.id}
                                title={item.title}
                                cover={getStaticImage("")}
                            />
                        </Col>
                    ))}
                </Row>
            </Row>
            <Modal
                title="Создание пространства"
                open={isCreateOpen}
                onOk={handleCreate}
                onCancel={() => setIsCreateOpen(false)}
                okText="Создать"
                cancelText="Отмена"
                confirmLoading={isCreating}
                destroyOnClose={true}
            >
                <Form form={form} layout="vertical" preserve={false}>
                    <Form.Item
                        name="title"
                        label="Название"
                        rules={[
                            {
                                required: true,
                                whitespace: true,
                                message: "Введите название пространства",
                            },
                            {
                                min: 3,
                                message:
                                    "Название пространства должно содержать не менее 3 символов",
                            },
                        ]}
                    >
                        <Input
                            placeholder="Например, Cuply Community"
                            maxLength={80}
                        />
                    </Form.Item>
                    <Form.Item name="description" label="Описание">
                        <Input.TextArea
                            placeholder="Расскажите, о чём ваше пространство"
                            autoSize={{ minRows: 3, maxRows: 6 }}
                            maxLength={1000}
                        />
                    </Form.Item>
                    <Form.Item name="game_ids" label="Игры">
                        <Select
                            mode="multiple"
                            allowClear
                            placeholder="Выберите игры"
                            optionFilterProp="label"
                            options={(games ?? []).map((game) => ({
                                value: game.id,
                                label: game.name,
                            }))}
                        />
                    </Form.Item>
                </Form>
            </Modal>
        </Layout.Content>
    );
};

export default SpacesPage;
