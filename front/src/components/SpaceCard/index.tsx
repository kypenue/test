import s from "./style.module.scss";
import Link from "next/link";

export interface SpaceCardProps {
    title: string;
    cover: string;
    id: string | number;
}

export const SpaceCard = ({ title, cover, id }: SpaceCardProps) => {
    return (
        <Link href={`/space/${id}`}>
            <article className={s.card}>
                <img className={s["card__background"]} src={cover} />
                <div className={s["card__content"]}>
                    <h2 className={s["card__title"]}>{title}</h2>
                </div>
            </article>
        </Link>
    );
};
