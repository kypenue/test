"use client";
import { Col, Row } from "antd";
import { ContentCard } from "@/components/ContentCard";
import { PanelPersonalForm } from "@/components/PanelPersonalForm";
import { PanelAboutForm } from "@/components/PanelAboutForm";
import { PanelSocialLinks } from "@/components/PanelSocialLinks";

const ProfilePage = () => {
    return (
        <Row gutter={[24, 24]}>
            <Col span={24}>
                <ContentCard title={"Редактировать информацию о себе"}>
                    <PanelPersonalForm />
                </ContentCard>
            </Col>
            <Col span={24}>
                <ContentCard title={"Информация о себе"}>
                    <PanelAboutForm />
                </ContentCard>
            </Col>
            <Col span={24}>
                <ContentCard title={"Ссылки на соцсети"}>
                    <PanelSocialLinks />
                </ContentCard>
            </Col>
        </Row>
    );
};

export default ProfilePage;
