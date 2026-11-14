import { SocialLinks } from "@/components/SocialLinks";

import s from "./style.module.scss";

const CONTACT_LINES = [
    "Канноев Никита Владимирович",
    "ИНН 510304144043",
    "Самозанятый, плательщик налога на профессиональный доход",
];

const ContactsPage = () => {
    return (
        <div className={s.page}>
            <section className={s.card}>
                <h1 className={s.title}>Контакты</h1>

                <div className={s.list}>
                    {CONTACT_LINES.map((line) => (
                        <p key={line} className={s.line}>
                            {line}
                        </p>
                    ))}
                    <p className={s.line}>
                        Email:{" "}
                        <a
                            className={s.link}
                            href="mailto:oldskillcup@outlook.com"
                        >
                            oldskillcup@outlook.com
                        </a>
                    </p>
                </div>

                <SocialLinks size={32} className={s.socials} />
            </section>
        </div>
    );
};

export default ContactsPage;
