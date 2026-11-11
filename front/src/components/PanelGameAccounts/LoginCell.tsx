// @ts-nocheck
import {
    Button,
    Col,
    Flex,
    Form,
    Input,
    Popconfirm,
    Row,
    Tooltip,
    Typography,
} from "antd";
import { DeleteOutlined, EditOutlined } from "@ant-design/icons";

import { GamersTableColumns } from "@/shared/types/models/Games";

interface LoginCellProps<T> {
    isMobile: boolean;
    editable: boolean;
    dataIndex: string;
    record: T;
    onEdit: (record: T) => void;
    onDelete: ((record: T) => void) | null;
}

const checkLogin = (_: any, value?: string) => {
    const login = value?.trim() ?? "";

    if (!login.length) {
        return Promise.reject(new Error("Введите никнейм"));
    }
    if (login.includes("@")) {
        return Promise.reject(new Error("Недопустимый символ @"));
    }
    if (login.length > 50) {
        return Promise.reject(
            new Error("Никнейм не должен быть длиннее 50 символов"),
        );
    }

    return Promise.resolve();
};

export const LoginCell = <T extends GamersTableColumns>({
    isMobile,
    editable,
    dataIndex,
    record,
    onEdit,
    onDelete,
}: LoginCellProps<T>) => {
    const onEditItem = () => onEdit(record);

    if (isMobile) {
        return (
            <Row justify="space-between" style={{ padding: "10px 0" }}>
                {editable ? (
                    <>
                        <Col>
                            <Typography.Text
                                type="secondary"
                                style={{ marginRight: 10 }}
                            >
                                EA ID:
                            </Typography.Text>
                        </Col>
                        <Col span={14}>
                            <Tooltip
                                trigger={["focus"]}
                                title="Никнейм, по которому вас смогут найти другие игроки"
                                placement="topLeft"
                            >
                                <Form.Item
                                    rules={[{ validator: checkLogin }]}
                                    validateTrigger={["onBlur"]}
                                    name={dataIndex}
                                    style={{
                                        margin: 0,
                                        display: "inline-flex",
                                    }}
                                >
                                    <Input
                                        prefix={<EditOutlined />}
                                        style={{ width: "100%" }}
                                        maxLength={50}
                                        autoComplete={"off"}
                                    />
                                </Form.Item>
                            </Tooltip>
                        </Col>
                    </>
                ) : (
                    <>
                        <Col>
                            <Typography.Text
                                type="secondary"
                                style={{ marginRight: 10 }}
                            >
                                EA ID:
                            </Typography.Text>
                        </Col>
                        <Col>
                            <Typography.Text>{record.login}</Typography.Text>
                        </Col>
                        <Col span={24}>
                            <Row gutter={8} style={{ marginTop: 20 }}>
                                <Col span={onDelete ? 12 : 24}>
                                    <Button
                                        block
                                        type="primary"
                                        onClick={onEditItem}
                                        icon={<EditOutlined />}
                                    >
                                        Редактировать
                                    </Button>
                                </Col>
                                {onDelete && (
                                    <Col span={12}>
                                        <Popconfirm
                                            title="Удалить игровой аккаунт?"
                                            description={record.login}
                                            okText="Удалить"
                                            cancelText="Отмена"
                                            okButtonProps={{ danger: true }}
                                            onConfirm={() =>
                                                onDelete(record)
                                            }
                                        >
                                            <Button
                                                block
                                                danger
                                                icon={<DeleteOutlined />}
                                            >
                                                Удалить
                                            </Button>
                                        </Popconfirm>
                                    </Col>
                                )}
                            </Row>
                        </Col>
                    </>
                )}
            </Row>
        );
    }

    return (
        <>
            {editable ? (
                <Row wrap={false}>
                    <Col>
                        <Tooltip
                            trigger={["focus"]}
                            title="Никнейм, по которому вас смогут найти другие игроки"
                            placement="topLeft"
                        >
                            <Form.Item
                                rules={[{ validator: checkLogin }]}
                                validateTrigger={["onBlur"]}
                                name={dataIndex}
                                style={{ margin: 0, display: "inline-flex" }}
                            >
                                <Input
                                    prefix={<EditOutlined />}
                                    maxLength={50}
                                    title="Символ @ не используется в никах"
                                    placeholder="Игровой аккаунт"
                                    autoComplete={"off"}
                                />
                            </Form.Item>
                        </Tooltip>
                    </Col>
                </Row>
            ) : (
                <Flex
                    justify={"center"}
                    align={"center"}
                    gap={4}
                    style={{ width: "100%" }}
                >
                    {record.login}
                    <Button
                        type="link"
                        onClick={onEditItem}
                        icon={<EditOutlined />}
                        title="Редактировать"
                    />
                    {onDelete && (
                        <Popconfirm
                            title="Удалить игровой аккаунт?"
                            description={record.login}
                            okText="Удалить"
                            cancelText="Отмена"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => onDelete(record)}
                        >
                            <Button
                                type="link"
                                danger
                                icon={<DeleteOutlined />}
                                title="Удалить"
                            />
                        </Popconfirm>
                    )}
                </Flex>
            )}
        </>
    );
};
