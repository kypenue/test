"use client";

import Link from "next/link";
import { FaTelegramPlane, FaTwitch } from "react-icons/fa";
import s from "./style.module.scss";

const MENU_LINKS: { href: string; label: string }[] = [
    { href: "/organizers", label: "Главная" },
    { href: "/organizers#about", label: "О нас" },
    { href: "/organizers#supported-games", label: "Игры" },
    { href: "/organizers#stages", label: "Форматы" },
    { href: "/tournaments", label: "Турниры" },
    { href: "/s", label: "Пространства" },
    { href: "/organizers#pricing", label: "Цены" },
    { href: "/organizers#contact", label: "Поддержка" },
];

/** Десктоп: строки как в макете (не сетка 3×N). */
const MENU_DESKTOP_ROWS: { href: string; label: string }[][] = [
    [MENU_LINKS[0], MENU_LINKS[1], MENU_LINKS[2]],
    [MENU_LINKS[3], MENU_LINKS[4]],
    [MENU_LINKS[5], MENU_LINKS[6], MENU_LINKS[7]],
];

const EXTRA_LINKS: { href: string; label: string }[] = [
    { href: "/cookies-policy", label: "Политика cookie" },
    { href: "/privacy-policy", label: "Политика конфиденциальности" },
    { href: "/personal-policy", label: "Правила обработки ПД" },
];

const CopyrightBlock = ({ className }: { className?: string }) => (
    <div className={className}>
        <span>Все права защищены.</span>
        <span>© 2024–2026</span>
    </div>
);

const SOCIAL_LINKS = [
    {
        href: "https://t.me/OLDSKILL_CUP",
        label: "Telegram",
        network: "telegram",
        icon: <FaTelegramPlane aria-hidden />,
    },
    {
        href: "https://www.twitch.tv/oldskillcup",
        label: "Twitch",
        network: "twitch",
        icon: <FaTwitch aria-hidden />,
    },
] as const;

const SocialLinks = () => (
    <div className={s.socials}>
        {SOCIAL_LINKS.map((item) => (
            <a
                key={item.href}
                href={item.href}
                className={s.socialLink}
                data-network={item.network}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.label}
                title={item.label}
            >
                {item.icon}
            </a>
        ))}
    </div>
);

export const SiteFooter = () => {
    return (
        <footer className={s.footer}>
            <div className={s.inner}>
                <div className={s.topGrid}>
                    <section className={s.topCol}>
                        <h2 className={s.blockTitle}>Меню</h2>
                        <nav aria-label="Меню подвала">
                            <div className={s.menuDesktop}>
                                {MENU_DESKTOP_ROWS.map((row, rowIndex) => (
                                    <div
                                        key={rowIndex}
                                        className={s.menuDesktopRow}
                                    >
                                        {row.map((item) => (
                                            <Link
                                                key={item.href + item.label}
                                                href={item.href}
                                                className={s.link}
                                            >
                                                {item.label}
                                            </Link>
                                        ))}
                                    </div>
                                ))}
                            </div>
                            <div className={s.menuMobile}>
                                {MENU_LINKS.map((item) => (
                                    <Link
                                        key={`m-${item.href}-${item.label}`}
                                        href={item.href}
                                        className={s.link}
                                    >
                                        {item.label}
                                    </Link>
                                ))}
                            </div>
                        </nav>
                    </section>

                    <section className={s.topCol}>
                        <h2 className={s.blockTitle}>Дополнительно</h2>
                        <ul className={s.extraList}>
                            {EXTRA_LINKS.map((item) => (
                                <li key={item.href + item.label}>
                                    <Link
                                        href={item.href}
                                        className={s.link}
                                    >
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className={s.topCol}>
                        <h2 className={s.blockTitle}>Контакты</h2>
                        <div className={s.contacts}>
                            <span>Канноев Никита Владимирович</span>
                            <span>ИНН 510304144043</span>
                            <span>
                                Самозанятый, плательщик налога на
                                профессиональный доход
                            </span>
                            <span>
                                Email:{" "}
                                <a
                                    className={s.link}
                                    href="mailto:oldskillcup@outlook.com"
                                >
                                    oldskillcup@outlook.com
                                </a>
                            </span>
                        </div>
                    </section>
                </div>

                <div className={s.bottomDesktop}>
                    <Link href="/" className={s.brandWrap}>
                        <img
                            src="/footer-cuplypro.svg"
                            alt="CUPLYPRO"
                            className={s.brandImg}
                            width={792}
                            height={109}
                            decoding="async"
                        />
                    </Link>
                    <div className={s.bottomRight}>
                        <SocialLinks />
                        <CopyrightBlock className={s.copyright} />
                    </div>
                </div>

                <div className={s.bottomMobile}>
                    <SocialLinks />
                    <CopyrightBlock className={s.copyright} />
                    <Link href="/" className={s.brandWrap}>
                        <img
                            src="/footer-cuplypro.svg"
                            alt="CUPLYPRO"
                            className={s.brandImg}
                            width={792}
                            height={109}
                            decoding="async"
                        />
                    </Link>
                </div>
            </div>
        </footer>
    );
};
