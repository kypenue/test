"use client";

import { Col, Row, Typography } from "antd";

import s from "./style.module.scss";

const CONTACT_LINES = [
    "Канноев Никита Владимирович",
    "ИНН 510304144043",
    "Самозанятый, плательщик налога на профессиональный доход",
];

const ContactsPage = () => {
    return (
        <div className={s.contacts}>
            <Row style={{ margin: 0 }} gutter={[16, 16]}>
                <Col span={24}>
                    <Typography.Title>Контакты</Typography.Title>
                </Col>
                <Col span={24}>
                    <div className={s.list}>
                        {CONTACT_LINES.map((line) => (
                            <p key={line} className={s.line}>
                                {line}
                            </p>
                        ))}
                        <p className={s.line}>
                            Email:{" "}
                            <a
                                className={s.link}
                                href="mailto:oldskillcup@outlook.com"
                            >
                                oldskillcup@outlook.com
                            </a>
                        </p>
                    </div>
                </Col>
            </Row>
        </div>
    );
};

export default ContactsPage;
