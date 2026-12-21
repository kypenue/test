import {
    FaGlobe,
    FaTelegramPlane,
    FaTwitch,
    FaVk,
    FaYoutube,
} from "react-icons/fa";
import type { ReactNode } from "react";
import { MaxIcon } from "@/components/MaxIcon";
import {
    getSocialNetwork,
    getSocialNetworkLabel,
    type SocialNetwork,
} from "@/shared/lib/socialLinks";
import s from "./style.module.scss";

type Props = {
    /** Ник в Telegram без @. Ссылка на профиль строится здесь. */
    tgLogin?: string | null;
    /** Порядок ссылок сохраняется таким, каким его выставил владелец. */
    links?: string[] | null;
    /** Диаметр кружка в px. */
    size?: number;
};

const ICONS: Record<SocialNetwork, ReactNode> = {
    telegram: <FaTelegramPlane aria-hidden />,
    twitch: <FaTwitch aria-hidden />,
    youtube: <FaYoutube aria-hidden />,
    vk: <FaVk aria-hidden />,
    max: <MaxIcon />,
    web: <FaGlobe aria-hidden />,
};

type Item = {
    key: string;
    href: string;
    network: SocialNetwork;
    label: string;
};

export const UserSocialLinks = ({ tgLogin, links, size = 32 }: Props) => {
    const items: Item[] = [];

    // Telegram хранится в общем списке ссылок. Старый tg_login показываем
    // только как запасной вариант, если список ссылок ещё не приходил.
    if (links == null && tgLogin) {
        const cleanLogin = tgLogin.trim().replace(/^@+/, "");
        if (cleanLogin) {
            items.push({
                key: "telegram",
                href: `https://t.me/${cleanLogin}`,
                network: "telegram",
                label: `Telegram: @${cleanLogin}`,
            });
        }
    }

    (links ?? []).forEach((url, index) => {
        items.push({
            key: `${index}-${url}`,
            href: url,
            network: getSocialNetwork(url),
            label: getSocialNetworkLabel(url),
        });
    });

    if (items.length === 0) return null;

    return (
        <div className={s.socials}>
            {items.map((item) => (
                <a
                    key={item.key}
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
                        fontSize: Math.round(size * 0.53),
                    }}
                >
                    {ICONS[item.network]}
                </a>
            ))}
        </div>
    );
};
