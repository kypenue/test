"use client";

import { App, Button, Col, Form, Input, Row, Skeleton } from "antd";
import React, { useEffect, useState } from "react";
import {
    useGetCurrentUserQuery,
    useUpdateUserMutation,
} from "@/services/User/user";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import { ABOUT_MAX_LENGTH } from "@/shared/lib/socialLinks";

/**
 * Редактирование свободного текста «Информация о себе».
 *
 * Поле хранится отдельно от основных данных профиля, поэтому и
 * сохраняется отдельной кнопкой: так случайная правка ника не
 * отправляется вместе с текстом.
 */
export const PanelAboutForm = () => {
    const { message } = App.useApp();
    const { currentData: user, isLoading } = useGetCurrentUserQuery();
    const [updateUser, { isLoading: isSaving }] = useUpdateUserMutation();

    const [value, setValue] = useState("");
    const [isInitialized, setIsInitialized] = useState(false);

    useEffect(() => {
        if (!isInitialized && user) {
            setValue(user.about ?? "");
            setIsInitialized(true);
        }
    }, [isInitialized, user]);

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!user) return;

        updateUser({
            id: user.id,
            about: value.trim() || null,
        }).then((res) => {
            if ("data" in res && res.data) {
                message.success("Информация сохранена");
            }
            if ("error" in res && res.error) {
                getErrorMessage(res.error, message);
            }
        });
    };

    const handleReset = () => {
        setValue(user?.about ?? "");
    };

    if (isLoading && !user) {
        return <Skeleton active paragraph={{ rows: 3 }} />;
    }

    return (
        <form onSubmit={handleSubmit}>
            <Form.Item
                layout="vertical"
                label="Информация о себе"
                extra="Этот текст увидят все посетители вашего профиля."
            >
                <Input.TextArea
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    placeholder="Расскажите о себе: опыт, любимые игры, достижения…"
                    autoSize={{ minRows: 4, maxRows: 10 }}
                    maxLength={ABOUT_MAX_LENGTH}
                    showCount
                />
            </Form.Item>
            <Form.Item style={{ marginBottom: 0 }}>
                <Row gutter={[8, 8]}>
                    <Col xs={24} sm={12}>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={isSaving}
                            block
                        >
                            Сохранить изменения
                        </Button>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Button
                            onClick={handleReset}
                            disabled={isSaving}
                            block
                        >
                            Отменить изменения
                        </Button>
                    </Col>
                </Row>
            </Form.Item>
        </form>
    );
};
