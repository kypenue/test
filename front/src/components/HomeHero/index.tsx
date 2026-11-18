"use client";

import Image from "next/image";
import Link from "next/link";
import {
    CONTACT_HREF,
    HERO_BG,
    HERO_SUBTITLE,
    HERO_SUBTITLE_NOTE,
} from "./constants";
import s from "./style.module.scss";

export const HomeHero = () => {
    return (
        <section className={s.root} aria-label="Главный баннер">
            <div className={s.wrap}>
                <div className={s.bannerCard}>
                    <div className={s.bannerBg} aria-hidden>
                        <Image
                            src={HERO_BG}
                            alt=""
                            fill
                            className={s.bannerImg}
                            priority
                            sizes="(max-width: 1200px) 100vw, 1200px"
                        />
                    </div>

                    <div className={s.heroMain}>
                        <h1 className={s.title}>
                            Игровая площадка для проведения мероприятий
                        </h1>
                        <p className={s.subtitle}>
                            {HERO_SUBTITLE}
                            <br />
                            {HERO_SUBTITLE_NOTE}
                        </p>

                        <Link href={CONTACT_HREF} className={s.cta}>
                            Связаться с нами
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
};
