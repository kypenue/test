"use client";

import Link from "next/link";
import { Button } from "antd";
import { Code404, LogoMark } from "./Graphics";
import s from "./style.module.scss";

type NotFoundViewProps = {
    title?: string;
    description?: string;
};

const DEFAULT_TITLE = "Страница не найдена";
const DEFAULT_DESCRIPTION =
    "Похоже, эта страница выбыла из турнирной сетки. Проверьте адрес или вернитесь на главную — там всё на месте.";

export const NotFoundView = ({
    title = DEFAULT_TITLE,
    description = DEFAULT_DESCRIPTION,
}: NotFoundViewProps) => {
    return (
        <section className={s.root} aria-labelledby="not-found-title">
            <div className={s.inner}>
                <Link href="/" aria-label="CUPLY — на главную">
                    <LogoMark className={s.logoMark} />
                </Link>

                <Code404 className={s.code} />

                <div className={s.textBlock}>
                    <h1 id="not-found-title" className={s.title}>
                        {title}
                    </h1>
                    <p className={s.description}>{description}</p>

                    <div className={s.actions}>
                        <Button type="primary" size="large" href="/">
                            На главную
                        </Button>
                        <Button size="large" href="/tournaments">
                            К турнирам
                        </Button>
                    </div>

                    <p className={s.hint}>
                        Если вы уверены, что страница должна существовать,
                        напишите нам в{" "}
                        <a
                            href="https://t.me/cuply_bot"
                            target="_blank"
                            rel="noreferrer"
                        >
                            Telegram
                        </a>
                        .
                    </p>
                </div>
            </div>
        </section>
    );
};
