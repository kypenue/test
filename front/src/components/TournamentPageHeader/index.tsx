"use client";
import { Button, Col, Row, Typography } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";
import { useRouter } from "next/navigation";
import { ReactNode } from "react";

export interface TournamentPageHeaderProps {
    /** Название турнира — всегда по центру страницы. */
    title?: ReactNode;
    /** Свой обработчик «Назад». По умолчанию — history.back(). */
    onBack?: () => void;
    /**
     * Запасная ссылка для кнопки «Назад». Нужна, чтобы кнопка работала
     * даже до гидрации (и при открытии страницы в новой вкладке, где
     * history.back() некуда возвращаться).
     */
    backHref?: string;
    /** Скрыть кнопку «Назад» (например, если она стоит в углу страницы). */
    showBackButton?: boolean;
}

/**
 * Шапка турнирной страницы с кнопкой «Назад» и названием турнира.
 *
 * Боковые колонки имеют одинаковую ширину (flex: 1 1 0), поэтому название
 * стоит ровно по центру независимо от ширины кнопки «Назад» и от длины
 * названия турнира. Компонент общий: его используют страницы матча и серии,
 * и его же стоит подключать на новых турнирных страницах.
 */
export const TournamentPageHeader = ({
    title,
    onBack,
    backHref,
    showBackButton = true,
}: TournamentPageHeaderProps) => {
    const router = useRouter();
    // До планшета кнопка «Назад» — только стрелка, чтобы не наезжать
    // на название турнира.
    const { md } = useBreakpoint();
    const isCompact = !md;

    const handleBack = (event: React.MouseEvent) => {
        if (onBack) {
            event.preventDefault();
            onBack();
            return;
        }
        // Без запасной ссылки оставляем history.back().
        if (!backHref) {
            event.preventDefault();
            router.back();
        }
    };

    return (
        <Row align={"middle"} wrap={false}>
            <Col flex={"1 1 0"}>
                {showBackButton && (
                    <Button
                        size={"large"}
                        href={backHref}
                        onClick={handleBack}
                        icon={<ArrowLeftOutlined />}
                        aria-label="Назад"
                        title="Назад"
                    >
                        {!isCompact && "Назад"}
                    </Button>
                )}
            </Col>
            <Col
                flex={"0 1 auto"}
                style={{ minWidth: 0, textAlign: "center" }}
            >
                <Typography.Title
                    level={isCompact ? 4 : 3}
                    style={{
                        margin: 0,
                        textAlign: "center",
                        overflowWrap: "anywhere",
                    }}
                >
                    {title}
                </Typography.Title>
            </Col>
            <Col flex={"1 1 0"} />
        </Row>
    );
};
