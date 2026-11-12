"use client";

import { Col, Row } from "antd";
import { useGetCommunitiesQuery } from "@/services/Communities/community";
import { SpaceMiniCard } from "@/components/SpaceMiniCard";
import s from "./style.module.scss";

const POPULAR_SPACES_LIMIT = 3;

export const PopularSpaces = () => {
    const { currentData } = useGetCommunitiesQuery({
        page: 1,
        per_page: POPULAR_SPACES_LIMIT,
    });

    // На главной показываем не больше трёх пространств: остальные —
    // по кнопке «Показать больше». Карусель убрана, карточки идут сеткой.
    const spaces = (currentData?.payload ?? []).slice(
        0,
        POPULAR_SPACES_LIMIT,
    );

    return (
        <div className={s.wrapper}>
            {spaces.length > 0 && (
                <Row gutter={[16, 16]}>
                    {spaces.map((space) => (
                        <Col key={space.id} xs={24} sm={12} lg={8}>
                            <SpaceMiniCard space={space} />
                        </Col>
                    ))}
                </Row>
            )}
        </div>
    );
};
