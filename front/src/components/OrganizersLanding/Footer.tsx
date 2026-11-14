"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { SocialLinks } from "@/components/SocialLinks";

const Footer = () => {
    const currentYear = new Date().getFullYear();
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const checkIfMobile = () => {
            setIsMobile(window.innerWidth < 768);
        };

        checkIfMobile();
        window.addEventListener("resize", checkIfMobile);

        return () => window.removeEventListener("resize", checkIfMobile);
    }, []);

    return (
        <footer
            style={{
                backgroundColor: "var(--background)",
                paddingTop: "3rem",
                paddingBottom: "2rem",
                borderTop: "1px solid rgba(255, 255, 255, 0.1)",
            }}
        >
            <div
                style={{
                    maxWidth: "80rem",
                    margin: "0 auto",
                    padding: "0 1rem",
                }}
            >
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: isMobile
                            ? "1fr"
                            : "repeat(3, 1fr)",
                        gap: "2rem",
                        marginBottom: "2rem",
                    }}
                >
                    <div>
                        <div style={{ marginBottom: "1.5rem" }}>
                            <Image
                                src="/logo.svg"
                                alt="CUPLY Logo"
                                width={120}
                                height={40}
                            />
                        </div>
                        <p
                            style={{
                                color: "var(--text-secondary)",
                                marginBottom: "1rem",
                            }}
                        >
                            Современная платформа для проведения любительских
                            киберспортивных турниров
                        </p>
                    </div>
                    <div></div>

                    <div>
                        <h4
                            style={{
                                fontSize: "1.25rem",
                                fontWeight: "bold",
                                marginBottom: "1rem",
                            }}
                        >
                            Социальные сети
                        </h4>
                        <div style={{ display: "flex", marginBottom: "1rem" }}>
                            <SocialLinks size={48} />
                        </div>
                        <p
                            style={{
                                color: "var(--text-secondary)",
                                marginTop: 0,
                                fontSize: "0.875rem",
                            }}
                        >
                            Будьте в курсе новых возможностей CUPLY
                        </p>
                    </div>
                </div>

                <div
                    style={{
                        paddingTop: "0",
                        display: "flex",
                        flexDirection: isMobile ? "column" : "row",
                        justifyContent: "space-between",
                        alignItems: isMobile ? "center" : "flex-start",
                        gap: isMobile ? "1rem" : "0",
                        textAlign: isMobile ? "center" : "left",
                        color: "var(--text-secondary)",
                        fontSize: "0.875rem",
                    }}
                >
                    <div>© {currentYear} CUPLY. Все права защищены.</div>
                    <div style={{ display: "flex", gap: "1.5rem" }}>
                        <Link
                            href="/cookies-policy"
                            style={{
                                color: "var(--text-secondary)",
                                transition: "color 0.3s",
                                textDecoration: "none",
                            }}
                            onMouseOver={(e) =>
                                (e.currentTarget.style.color = "var(--accent)")
                            }
                            onMouseOut={(e) =>
                                (e.currentTarget.style.color =
                                    "var(--text-secondary)")
                            }
                        >
                            Политика обработки файлов Cookie
                        </Link>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
