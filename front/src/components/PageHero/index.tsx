import Image from "next/image";
import { ReactNode } from "react";
import { HERO_BG } from "@/components/HomeHero/constants";
import s from "./style.module.scss";

export interface PageHeroProps {
    title: string;
    subtitle?: ReactNode;
    /** Кнопки и прочие действия под подзаголовком. */
    actions?: ReactNode;
    /** Дополнительный контент (например, поиск) внутри баннера. */
    children?: ReactNode;
}

/**
 * Баннер для списочных страниц («Турниры», «Пространства»).
 *
 * Использует тот же фон, что и главная: изображение растягивается на
 * всю карточку, а градиент внизу мягко переводит его в фон страницы.
 */
export const PageHero = ({
    title,
    subtitle,
    actions,
    children,
}: PageHeroProps) => (
    <section className={s.root} aria-label={title}>
        <div className={s.background} aria-hidden>
            <Image
                src={HERO_BG}
                alt=""
                fill
                priority
                sizes="(max-width: 1200px) 100vw, 1200px"
                className={s.backgroundImage}
            />
        </div>

        <div className={s.content}>
            <h1 className={s.title}>{title}</h1>
            {subtitle && <p className={s.subtitle}>{subtitle}</p>}
            {(actions || children) && (
                <div className={s.controls}>
                    {children}
                    {actions && <div className={s.actions}>{actions}</div>}
                </div>
            )}
        </div>
    </section>
);
