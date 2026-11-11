import { Button, Col, Row, Typography } from "antd";

interface ActionControlsProps {
    isEditing: boolean;
    isSaving?: boolean;
    isLimitReached?: boolean;
    onAdd: () => void;
    onSave: () => void;
    onCancel: () => void;
}

export const ActionControls = ({
    isEditing,
    isSaving,
    isLimitReached,
    onAdd,
    onSave,
    onCancel,
}: ActionControlsProps) => {
    return (
        <Row>
            <Col span={24} offset={0}>
                {!isEditing && (
                    <>
                        <Button
                            type="primary"
                            size="large"
                            block
                            style={{ marginTop: 36, padding: 18 }}
                            onClick={onAdd}
                            disabled={isLimitReached || isSaving}
                        >
                            Добавить игровые аккаунты
                        </Button>
                        {isLimitReached && (
                            <Typography.Text
                                type="secondary"
                                style={{
                                    display: "block",
                                    marginTop: 8,
                                    textAlign: "center",
                                }}
                            >
                                Достигнут лимит игровых аккаунтов: 12
                            </Typography.Text>
                        )}
                    </>
                )}
                {isEditing && (
                    <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
                        <Col sm={12} xs={24}>
                            <Button
                                type="default"
                                size="large"
                                block
                                style={{
                                    display: "inline-flex",
                                }}
                                onClick={onCancel}
                                disabled={isSaving}
                            >
                                Не сохранять
                            </Button>
                        </Col>
                        <Col sm={12} xs={24}>
                            <Button
                                type="primary"
                                size="large"
                                block
                                style={{
                                    display: "inline-flex",
                                }}
                                onClick={onSave}
                                loading={isSaving}
                            >
                                Сохранить изменения
                            </Button>
                        </Col>
                    </Row>
                )}
            </Col>
        </Row>
    );
};
