import { FaTelegramPlane, FaTwitch } from "react-icons/fa";

import s from "./style.module.scss";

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

type Props = {
    /** Диаметр кружка в px */
    size?: number;
    className?: string;
};

export const SocialLinks = ({ size = 24, className }: Props) => (
    <div className={`${s.socials} ${className ?? ""}`.trim()}>
        {SOCIAL_LINKS.map((item) => (
            <a
                key={item.href}
                href={item.href}
                className={s.link}
                data-network={item.network}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.label}
                title={item.label}
                style={{
                    width: size,
                    height: size,
                    fontSize: Math.round(size * 0.52),
                }}
            >
                {item.icon}
            </a>
        ))}
    </div>
);
