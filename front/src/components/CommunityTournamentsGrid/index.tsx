import { TournamentListModel } from "@/shared/types/models/Tournament";
import { TournamentMiniCard } from "@/components/TournamentMiniCard";
import { Col, Row } from "antd";
import s from "./style.module.scss";

export interface CommunityTournamentsGridProps {
    tournaments: TournamentListModel[];
}

/**
 * Количество карточек, которые умещаются в один ряд на широких экранах.
 * Остальные карточки занимают весь ряд.
 */
const IN_ROW_COUNT = 3;

/**
 * Сетка турниров пространства в стиле «Актуальных турниров» на главной:
 * три карточки в ряд с одинаковыми зазорами, каждая следующая карточка —
 * на всю ширину этих трёх. Раньше здесь использовался Carousel, из-за чего
 * карточки «съезжали» и меняли положение при перезагрузке страницы.
 */
export const CommunityTournamentsGrid = ({
    tournaments,
}: CommunityTournamentsGridProps) => {
    return (
        <Row gutter={[16, 16]}>
            {tournaments.map((item, index) => {
                const isInRow = index < IN_ROW_COUNT;
                const cardClassName = isInRow ? undefined : s.fullWidthCover;

                return (
                    <Col
                        key={item.id}
                        xs={24}
                        sm={isInRow ? 12 : 24}
                        lg={isInRow ? 8 : 24}
                    >
                        <TournamentMiniCard
                            tournament={item}
                            coverClassName={cardClassName}
                        />
                    </Col>
                );
            })}
        </Row>
    );
};
