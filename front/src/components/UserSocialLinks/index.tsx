import {
    FaGlobe,
    FaTelegramPlane,
    FaTwitch,
    FaVk,
    FaYoutube,
} from "react-icons/fa";
import type { ReactNode } from "react";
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

/**
 * Официальный знак MAX: толстое круглое «облачко» с хвостиком слева
 * внизу и вырезанным кругом внутри (fill-rule evenodd).
 */
const MaxIcon = () => (
    <svg
        viewBox="78 54 840 840"
        width="1em"
        height="1em"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
        focusable="false"
    >
        <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M508.211 878.328c-75.007 0-109.864-10.95-170.453-54.75-38.325 49.275-159.686 87.783-164.979 21.9 0-49.456-10.95-91.248-23.36-136.873-14.782-56.21-31.572-118.807-31.572-209.508 0-216.626 177.754-379.597 388.357-379.597 210.785 0 375.947 171.001 375.947 381.604.707 207.346-166.595 376.118-373.94 377.224m3.103-571.585c-102.564-5.292-182.499 65.7-200.201 177.024-14.6 92.162 11.315 204.398 33.397 210.238 10.585 2.555 37.23-18.98 53.837-35.587a189.8 189.8 0 0 0 92.71 33.032c106.273 5.112 197.08-75.794 204.215-181.95 4.154-106.382-77.67-196.486-183.958-202.574Z"
        />
    </svg>
);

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

    if (tgLogin) {
        items.push({
            key: "telegram",
            href: `https://t.me/${tgLogin}`,
            network: "telegram",
            label: `Telegram: @${tgLogin}`,
        });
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
