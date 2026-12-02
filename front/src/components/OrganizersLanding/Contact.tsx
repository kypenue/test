"use client";

import { motion } from "framer-motion";
import { Button, Form, Input, Select, message, Typography } from "antd";
import {
    MailOutlined,
    PhoneOutlined,
    TeamOutlined,
    EnvironmentOutlined,
} from "@ant-design/icons";
import {
    useState,
    useEffect,
    type ChangeEvent,
    type ClipboardEvent,
    type FormEvent,
    type KeyboardEvent,
} from "react";
import { FaEnvelope, FaMailBulk, FaTelegram, FaTwitch } from "react-icons/fa";
import { useSendFeedbackMutation } from "@/services/Feedback/feedback";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import { tournamentApi } from "@/services/Stages/stages";
import { FeedbackModel } from "@/services/Feedback/feedback.model";

const Contact = () => {
    const [, setIsMobile] = useState(false);
    const [form] = Form.useForm();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const messageValue = Form.useWatch("message", form);
    const messageLength = messageValue?.length ?? 0;
    const [overflow, setOverflow] = useState<Record<string, boolean>>({});

    const markOverflow = (field: string) => {
        setOverflow((prev) =>
            prev[field] ? prev : { ...prev, [field]: true },
        );
    };

    const clearOverflow = (field: string) => {
        setOverflow((prev) =>
            prev[field] ? { ...prev, [field]: false } : prev,
        );
    };

    const overflowItemProps = (field: string) => ({
        validateStatus: overflow[field] ? ("error" as const) : undefined,
        help: overflow[field] ? "Максимум 200 символов" : undefined,
    });

    const overflowInputProps = (field: string) => ({
        onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
            const el = e.currentTarget;
            if (e.key === "Backspace" || e.key === "Delete") {
                clearOverflow(field);
                return;
            }
            if (
                e.key.length === 1 &&
                el.selectionStart !== el.selectionEnd
            ) {
                clearOverflow(field);
                return;
            }
            if (
                el.value.length >= 200 &&
                e.key.length === 1 &&
                !e.ctrlKey &&
                !e.metaKey &&
                !e.altKey
            ) {
                markOverflow(field);
            }
        },
        onPaste: (e: ClipboardEvent<HTMLInputElement>) => {
            const el = e.currentTarget;
            const selected = Math.abs(
                (el.selectionEnd ?? 0) - (el.selectionStart ?? 0),
            );
            const pasted = e.clipboardData.getData("text").length;
            if (el.value.length - selected + pasted > 200) {
                markOverflow(field);
            } else {
                clearOverflow(field);
            }
        },
        onBeforeInput: (e: FormEvent<HTMLInputElement>) => {
            const native = e.nativeEvent as InputEvent;
            const el = e.currentTarget;
            if (native.inputType?.startsWith("delete")) {
                clearOverflow(field);
                return;
            }
            if (!native.inputType?.startsWith("insert")) {
                return;
            }
            const selected = Math.abs(
                (el.selectionEnd ?? 0) - (el.selectionStart ?? 0),
            );
            const inserted = native.data?.length ?? 0;
            if (el.value.length - selected + inserted > 200) {
                markOverflow(field);
            } else {
                clearOverflow(field);
            }
        },
        onInput: (e: FormEvent<HTMLInputElement>) => {
            if (e.currentTarget.value.length < 200) {
                clearOverflow(field);
            }
        },
        onChange: (e: ChangeEvent<HTMLInputElement>) => {
            if (e.target.value.length < 200) {
                clearOverflow(field);
            }
        },
        onBlur: () => clearOverflow(field),
    });

    useEffect(() => {
        const checkIfMobile = () => {
            setIsMobile(window.innerWidth < 768);
        };

        checkIfMobile();
        window.addEventListener("resize", checkIfMobile);

        return () => window.removeEventListener("resize", checkIfMobile);
    }, []);

    const onFinish = (values: FeedbackModel) => {
        setIsSubmitting(true);
        if (!values?.tg_login) {
            values.tg_login = "";
        }
        fetch(
            process.env.NEXT_PUBLIC_APP_URL + "/api/v1/feedback/send-feedback",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json;charset=utf-8",
                },
                body: JSON.stringify(values),
            },
        )
            .then((res) => {
                if (!res.ok) {
                    return res
                        .json()
                        .then((res) =>
                            getErrorMessage(
                                { data: res },
                                message,
                                "Произошла ошибка",
                            ),
                        );
                } else {
                    message.success(
                        "Ваше сообщение успешно отправлено! Мы свяжемся с вами в ближайшее время.",
                    );
                    form.resetFields();
                }
            })
            .finally(() => setIsSubmitting(false));
    };

    return (
        <section id="contact" className="contact">
            {/* Background effects */}
            <div className="contact__bg-glow contact__bg-glow--purple" />
            <div className="contact__bg-glow contact__bg-glow--blue" />

            <div className="contact__container">
                <motion.div
                    className="contact__header"
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                >
                    <h2 className="contact__header-title">
                        <span className="gradient-text">Связаться</span> с нашей
                        командой
                    </h2>
                    <p className="contact__header-subtitle">
                        Остались вопросы? Хотите обсудить индивидуальные условия
                        сотрудничества? Мы всегда на связи и готовы помочь!
                    </p>
                </motion.div>

                <div className="contact__content">
                    {/* Contact info */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5 }}
                    >
                        <div className="contact__info">
                            <h3 className="contact__info-title">
                                Наши контакты
                            </h3>
                            <p className="contact__info-subtitle">
                                Доступны для консультаций и помощи в организации
                                турниров
                            </p>
                        </div>

                        <div className="contact__links">
                            <div className="contact__link-item">
                                <div className="contact__icon-wrapper">
                                    <FaEnvelope className="contact__icon" />
                                </div>
                                <div className="contact__link-content">
                                    <h4 className="contact__link-content-title">
                                        Email
                                    </h4>
                                    <a
                                        href="mailto:oldskillcup@outlook.com"
                                        className="contact__link-content-link"
                                    >
                                        oldskillcup@outlook.com
                                    </a>
                                </div>
                            </div>

                            <div className="contact__link-item">
                                <div className="contact__icon-wrapper">
                                    <div className="contact__icon-container">
                                        <FaTwitch />
                                    </div>
                                </div>
                                <div className="contact__link-content">
                                    <h4 className="contact__link-content-title">
                                        Twitch
                                    </h4>
                                    <a
                                        href="https://www.twitch.tv/oldskillcup"
                                        className="contact__link-content-link"
                                    >
                                        @oldskillcup
                                    </a>
                                </div>
                            </div>
                            <div className="contact__link-item">
                                <div className="contact__icon-wrapper">
                                    <div className="contact__icon-container">
                                        <FaTelegram />
                                    </div>
                                </div>
                                <div className="contact__link-content">
                                    <h4 className="contact__link-content-title">
                                        Поддержка
                                    </h4>
                                    <a
                                        href="https://t.me/cuply_bot"
                                        className="contact__link-content-link contact__link-content-link--block"
                                    >
                                        @cuply_bot
                                    </a>
                                </div>
                            </div>
                            <div className="contact__link-item">
                                <div className="contact__icon-wrapper">
                                    <div className="contact__icon-container">
                                        <FaTelegram />
                                    </div>
                                </div>
                                <div className="contact__link-content">
                                    <h4 className="contact__link-content-title">
                                        Телеграм-канал
                                    </h4>
                                    <a
                                        href="https://t.me/OLDSKILL_CUP"
                                        className="contact__link-content-link"
                                    >
                                        @OLDSKILL_CUP
                                    </a>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Contact form */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                    >
                        <div id={"form"} className="contact__form">
                            <h3 className="contact__form-title">
                                Отправить сообщение
                                <br />
                                <Typography.Text
                                    style={{ color: "white", fontWeight: "40" }}
                                    type={"success"}
                                >
                                    Мы отвечаем в рабочее время в течение 4
                                    часов
                                </Typography.Text>
                            </h3>

                            <Form
                                form={form}
                                name="contact"
                                onFinish={onFinish}
                                layout="vertical"
                            >
                                <Form.Item
                                    name="name"
                                    rules={[
                                        {
                                            required: true,
                                            message:
                                                "Пожалуйста, введите ваше имя",
                                        },
                                        {
                                            max: 200,
                                            message: "Максимум 200 символов",
                                        },
                                    ]}
                                    {...overflowItemProps("name")}
                                    className="contact__form-input"
                                >
                                    <Input
                                        placeholder="Ваше имя*"
                                        size="large"
                                        maxLength={200}
                                        {...overflowInputProps("name")}
                                        className="form-control"
                                    />
                                </Form.Item>

                                <Form.Item
                                    name="email"
                                    rules={[
                                        {
                                            required: true,
                                            message:
                                                "Пожалуйста, введите ваш email",
                                        },
                                        {
                                            max: 200,
                                            message: "Максимум 200 символов",
                                        },
                                        {
                                            type: "email",
                                            message:
                                                "Пожалуйста, введите корректный email",
                                        },
                                    ]}
                                    {...overflowItemProps("email")}
                                    className="contact__form-input"
                                >
                                    <Input
                                        placeholder="Ваш email*"
                                        size="large"
                                        maxLength={200}
                                        {...overflowInputProps("email")}
                                        className="form-control"
                                    />
                                </Form.Item>

                                <Form.Item
                                    name="tg_login"
                                    rules={[
                                        {
                                            max: 200,
                                            message: "Максимум 200 символов",
                                        },
                                    ]}
                                    {...overflowItemProps("tg_login")}
                                    className="contact__form-input"
                                >
                                    <Input
                                        placeholder="Ваши контакты (VK, Max, Telegram и др.)"
                                        size="large"
                                        maxLength={200}
                                        {...overflowInputProps("tg_login")}
                                        className="form-control"
                                    />
                                </Form.Item>

                                <Form.Item
                                    name="message"
                                    rules={[
                                        {
                                            required: true,
                                            message:
                                                "Пожалуйста, введите ваше сообщение",
                                        },
                                        {
                                            max: 3000,
                                            message: "Максимум 3000 символов",
                                        },
                                    ]}
                                    extra={
                                        messageLength > 3000 ? (
                                            <div style={{ textAlign: "right" }}>
                                                {messageLength}
                                            </div>
                                        ) : undefined
                                    }
                                    className="contact__form-input"
                                >
                                    <Input.TextArea
                                        placeholder="Ваше сообщение*"
                                        rows={5}
                                        maxLength={4000}
                                        className="form-control"
                                    />
                                </Form.Item>

                                <Form.Item>
                                    <Button
                                        type="primary"
                                        htmlType="submit"
                                        size="large"
                                        className="btn-primary contact__form-button"
                                        loading={isSubmitting}
                                    >
                                        Отправить
                                    </Button>
                                </Form.Item>
                            </Form>
                        </div>
                    </motion.div>
                </div>
            </div>
        </section>
    );
};

export default Contact;
