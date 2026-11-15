"use client";

import { useState, useEffect, type MouseEvent } from "react";
import { Button, Drawer, Dropdown } from "antd";
import { DownOutlined, MenuOutlined } from "@ant-design/icons";
import Image from "next/image";
import Link from "next/link";
import { buildAuthHref } from "@/shared/lib/authReturn";

const Header = () => {
    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 50);
        };

        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const tournamentMenuItems = [
        {
            key: "tournaments-all",
            label: <Link href="/tournaments">Все турниры</Link>,
        },
        {
            key: "spaces",
            label: <Link href="/spaces">Пространства</Link>,
        },
    ];

    const navLinks = [
        { title: "Возможности", href: "#features" },
        { title: "Форматы турниров", href: "#stages" },
        { title: "Тарифы", href: "#pricing" },
        { title: "FAQ", href: "#faq" },
        { title: "Контакты", href: "#contact" },
    ];

    const toggleMobileMenu = () => {
        setMobileMenuOpen(!mobileMenuOpen);
    };

    // Переходы по якорям из шапки — плавно, без мгновенного прыжка.
    const scrollToSection = (
        event: MouseEvent<HTMLAnchorElement>,
        href: string,
    ) => {
        if (!href.startsWith("#")) {
            return;
        }
        const target = document.getElementById(href.slice(1));
        if (!target) {
            return;
        }
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", href);
    };

    // Use useEffect for media queries
    const [isDesktop, setIsDesktop] = useState(false);

    useEffect(() => {
        const checkIfDesktop = () => {
            setIsDesktop(window.innerWidth >= 768);
        };

        checkIfDesktop();
        window.addEventListener("resize", checkIfDesktop);

        return () => window.removeEventListener("resize", checkIfDesktop);
    }, []);

    return (
        <header className={`site-header ${scrolled ? "scrolled" : ""}`}>
            <div className="container flex items-center justify-between">
                <div className="header-left">
                    <Link href="/" className="flex items-center">
                        <Image
                            src="/logo.svg"
                            alt="CUPLY Logo"
                            width={120}
                            height={40}
                        />
                    </Link>
                    <Dropdown
                        menu={{ items: tournamentMenuItems }}
                        trigger={["click"]}
                        placement="bottomLeft"
                        overlayClassName="organizers-tournaments-dropdown"
                    >
                        <button
                            type="button"
                            className="tournaments-trigger"
                            aria-haspopup="menu"
                        >
                            Турниры <DownOutlined />
                        </button>
                    </Dropdown>
                </div>

                {/* Desktop Navigation */}
                <nav
                    className={`desktop-nav ${isDesktop ? "desktop-nav--visible" : "desktop-nav--hidden"}`}
                >
                    {navLinks.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="nav-link"
                            onClick={(event) =>
                                scrollToSection(event, link.href)
                            }
                        >
                            {link.title}
                        </Link>
                    ))}
                    <Button
                        type="primary"
                        size="large"
                        className="btn-primary"
                        href={buildAuthHref(true)}
                    >
                        Создать турнир
                    </Button>
                </nav>

                {/* Mobile Menu Button */}
                <Button
                    type="text"
                    className={`mobile-menu-button ${isDesktop ? "mobile-menu-button--hidden" : "mobile-menu-button--visible"}`}
                    onClick={toggleMobileMenu}
                    icon={<MenuOutlined className="mobile-menu-icon" />}
                />

                {/* Mobile Menu Drawer */}
                <Drawer
                    title={
                        <Image
                            src="/logo.svg"
                            alt="CUPLY Logo"
                            width={100}
                            height={32}
                        />
                    }
                    placement="right"
                    onClose={toggleMobileMenu}
                    open={mobileMenuOpen}
                    width={300}
                    className="mobile-menu-drawer"
                >
                    <div className="mobile-menu-content">
                        {navLinks.map((link) => (
                            <Link
                                key={link.href}
                                href={link.href}
                                className="nav-link mobile-nav-link"
                                onClick={(event) => {
                                    scrollToSection(event, link.href);
                                    toggleMobileMenu();
                                }}
                            >
                                {link.title}
                            </Link>
                        ))}
                        <div className="mobile-cta-wrapper">
                            <Button
                                type="primary"
                                size="large"
                                className="btn-primary w-full"
                                href={buildAuthHref(true)}
                                onClick={toggleMobileMenu}
                            >
                                Создать турнир
                            </Button>
                        </div>
                    </div>
                </Drawer>
            </div>
        </header>
    );
};

export default Header;
