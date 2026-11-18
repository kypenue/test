import { Button } from "antd";
import { clsx } from "clsx";
import s from "@/components/SeriesCard/SeriesCard.module.scss";
import { TeamLogo } from "@/components/TournamentPlaying/TeamLogo";
import { PlatformIcon } from "@/components/PlatformIcon";
import { UserAvatar } from "@/components/UserAvatar";
import Link from "next/link";
import { FaTelegramPlane, FaVk } from "react-icons/fa";
import { PlayCircleOutlined } from "@ant-design/icons";
import type { MouseEvent } from "react";
import { MaxIcon } from "@/components/MaxIcon";
import { getSocialNetwork } from "@/shared/lib/socialLinks";
import {
    MatchPlayerModel,
    MatchPlayerTeamModel,
} from "@/shared/types/models/Series";

export interface SeriesCardTeamProps {
    isMobile: boolean | undefined;
    playerAccount: MatchPlayerModel;
    team: MatchPlayerTeamModel | null | undefined;
    isFullView: boolean;
    videoLink?: string;
    /** Оставлен для совместимости: имя и фамилия больше не показываются. */
    showInitials?: boolean;
    /** Сторона карточки: левый игрок — слева, правый — зеркально справа. */
    align?: "left" | "right";
    /** Подвинуть блок ближе к счёту (большие карточки серии/матча). */
    shiftTowardsScore?: boolean;
    /**
     * Резервировать место под кнопку «Видео». Нужно, только когда у кого-то
     * из игроков пары кнопка реально показывается внутри блока: иначе под
     * ником остаётся пустая полоса и карточка выглядит несимметричной.
     */
    reserveVideoSpace?: boolean;
}

const getTelegramHref = (login?: string | null) => {
    if (!login) {
        return "";
    }
    return `https://t.me/${login.startsWith("@") ? login.substring(1) : login}`;
};

/**
 * Карточка игрока: сверху ник на сайте, под ним игровой аккаунт и
 * маленькие иконки соцсетей (Telegram/VK/MAX). Для правого игрока на
 * десктопе блок зеркалится, на мобильном всё выравнивается по центру.
 */
export const SeriesCardTeamLeft = ({
    isMobile,
    playerAccount,
    team,
    videoLink,
    align = "left",
    shiftTowardsScore = false,
    reserveVideoSpace = false,
}: SeriesCardTeamProps) => {
    const user = playerAccount.user;
    const telegramHref = getTelegramHref(user.tg_login);
    const socialLinks = user.social_links ?? [];
    const vkLink = socialLinks.find(
        (url) => getSocialNetwork(url) === "vk",
    );
    const maxLink = socialLinks.find(
        (url) => getSocialNetwork(url) === "max",
    );
    const hasSocials = Boolean(telegramHref || vkLink || maxLink);
    const isRight = align === "right" && !isMobile;
    const shouldShift = shiftTowardsScore && !isMobile;

    const logo = (team || playerAccount.team) && (
        <div className={s.teamLogo}>
            <TeamLogo
                size={60}
                team={playerAccount.team ? playerAccount.team : team!}
            />
        </div>
    );

    // Карточка в сетке обёрнута в ссылку на серию: клик по иконке
    // соцсети не должен уводить на страницу серии.
    const stopLinkPropagation = (event: MouseEvent<HTMLAnchorElement>) => {
        event.stopPropagation();
    };

    return (
        <div
            className={clsx(s.userCard, {
                [s.column]: isMobile,
                [s.userCardRight]: isRight,
                [s.playerShiftLeft]: shouldShift && !isRight,
                [s.playerShiftRight]: shouldShift && isRight,
            })}
        >
            {!isRight && logo}
            <div
                id={`user-${user.id?.toString()}`}
                className={clsx(s.playerInfo, {
                    [s.playerInfoRight]: isRight,
                })}
            >
                <div className={s.nickRow}>
                    <UserAvatar
                        photo={user.photo_url}
                        size={isMobile ? 26 : 32}
                        className={s.playerAvatar}
                    />
                    <Link href={`/${user.username}`} className={s.siteNick}>
                        {user.username}
                    </Link>
                </div>

                <div className={s.gameAccount}>
                    <PlatformIcon
                        fill={"white"}
                        size={isMobile ? 14 : 16}
                        platformName={playerAccount?.platform?.name ?? ""}
                    />
                    <span className={s.gameLogin}>{playerAccount.login}</span>
                </div>

                {hasSocials && (
                    <div
                        className={clsx(s.socialRow, {
                            [s.socialRowRight]: isRight,
                        })}
                    >
                        {telegramHref && (
                            <a
                                href={telegramHref}
                                className={s.socialIcon}
                                target={"_blank"}
                                rel={"noreferrer"}
                                aria-label={"Telegram"}
                                title={"Telegram"}
                                onClick={stopLinkPropagation}
                            >
                                <FaTelegramPlane />
                            </a>
                        )}
                        {vkLink && (
                            <a
                                href={vkLink}
                                className={s.socialIcon}
                                target={"_blank"}
                                rel={"noreferrer"}
                                aria-label={"VK"}
                                title={"VK"}
                                onClick={stopLinkPropagation}
                            >
                                <FaVk />
                            </a>
                        )}
                        {maxLink && (
                            <a
                                href={maxLink}
                                className={s.socialIcon}
                                target={"_blank"}
                                rel={"noreferrer"}
                                aria-label={"MAX"}
                                title={"MAX"}
                                onClick={stopLinkPropagation}
                            >
                                <MaxIcon />
                            </a>
                        )}
                    </div>
                )}

                {videoLink ? (
                    <Button
                        className={s.videoButton}
                        size={"small"}
                        icon={<PlayCircleOutlined />}
                        href={videoLink}
                        target={"_blank"}
                        rel={"noopener noreferrer"}
                    >
                        Видео
                    </Button>
                ) : (
                    /*
                     * Резерв — только если у второго игрока пары видео есть:
                     * тогда блоки остаются одной высоты и ники на одном
                     * уровне. Если видео нет ни у кого, пустой полосы быть
                     * не должно.
                     */
                    reserveVideoSpace && (
                        <span className={s.videoPlaceholder} aria-hidden />
                    )
                )}
            </div>
            {isRight && logo}
        </div>
    );
};
