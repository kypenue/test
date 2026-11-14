"use client";

import Link from "next/link";

import { SocialLinks } from "@/components/SocialLinks";

import s from "./style.module.scss";

const MENU_LINKS: { href: string; label: string; scrollToTop?: boolean }[] = [
    { href: "/", label: "Главная", scrollToTop: true },
    { href: "/organizers", label: "О нас" },
    { href: "/organizers#supported-games", label: "Игры" },
    { href: "/organizers#stages", label: "Форматы" },
    { href: "/tournaments", label: "Турниры" },
    { href: "/s", label: "Пространства" },
    { href: "/organizers#pricing", label: "Цены" },
    { href: "/organizers#contact", label: "Поддержка" },
];

const POLICY_LINKS: { href: string; label: string }[] = [
    { href: "/cookies-policy", label: "Политика cookie" },
    { href: "/privacy-policy", label: "Политика конфиденциальности" },
    { href: "/personal-policy", label: "Правила обработки ПД" },
    { href: "/contacts", label: "Контакты" },
];

export const SiteFooter = () => {
    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <footer className={s.footer}>
            <div className={s.inner}>
                <nav className={s.menu} aria-label="Меню подвала">
                    {MENU_LINKS.map((item) =>
                        item.scrollToTop ? (
                            <button
                                key={item.href + item.label}
                                type="button"
                                className={`${s.link} ${s.linkButton}`}
                                onClick={scrollToTop}
                            >
                                {item.label}
                            </button>
                        ) : (
                            <Link
                                key={item.href + item.label}
                                href={item.href}
                                className={s.link}
                            >
                                {item.label}
                            </Link>
                        ),
                    )}
                </nav>

                <nav className={s.policy} aria-label="Правовая информация">
                    {POLICY_LINKS.map((item) => (
                        <Link
                            key={item.href + item.label}
                            href={item.href}
                            className={s.link}
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <hr className={s.divider} />

                <div className={s.bottomRow}>
                    <Link
                        href="/"
                        className={s.brand}
                        aria-label="CUPLY — на главную"
                    >
                        <img
                            src="/footer-c.svg"
                            alt="CUPLY"
                            className={s.brandImg}
                            width={97}
                            height={109}
                            decoding="async"
                        />
                    </Link>
                    <p className={s.copyright}>
                        Все права защищены. © 2024–2026
                    </p>
                    <SocialLinks size={24} />
                </div>
            </div>
        </footer>
    );
};
