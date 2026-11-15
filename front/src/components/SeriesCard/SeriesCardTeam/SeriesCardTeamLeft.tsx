import { Button } from "antd";
import { clsx } from "clsx";
import s from "@/components/SeriesCard/SeriesCard.module.scss";
import { TeamLogo } from "@/components/TournamentPlaying/TeamLogo";
import { PlatformIcon } from "@/components/PlatformIcon";
import { UserAvatar } from "@/components/UserAvatar";
import Link from "next/link";
import { FaTelegramPlane } from "react-icons/fa";
import { PlayCircleOutlined } from "@ant-design/icons";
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
    /** Оставлен для совместимости: имя и фамилия теперь показываются всегда. */
    showInitials?: boolean;
    /** Сторона карточки: левый игрок — слева, правый — зеркально справа. */
    align?: "left" | "right";
    /** Подвинуть блок ближе к счёту (большие карточки серии/матча). */
    shiftTowardsScore?: boolean;
}

const getTelegramHref = (login?: string | null) => {
    if (!login) {
        return "";
    }
    return `https://t.me/${login.startsWith("@") ? login.substring(1) : login}`;
};

/**
 * Карточка игрока: сверху ник на сайте, посередине игровой аккаунт,
 * снизу имя и фамилия. Для правого игрока блок зеркалится, чтобы ники
 * стояли симметрично относительно счёта. Кнопка «Видео» оформлена как
 * обычная кнопка Ant Design (как «Назад» на странице пространства).
 */
export const SeriesCardTeamLeft = ({
    isMobile,
    playerAccount,
    team,
    isFullView,
    videoLink,
    align = "left",
    shiftTowardsScore = false,
}: SeriesCardTeamProps) => {
    const user = playerAccount.user;
    const fullName = [user.name, user.surname].filter(Boolean).join(" ");
    const telegramHref = getTelegramHref(user.tg_login);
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

                <div className={s.realName}>
                    <span className={s.realNameText}>{fullName}</span>
                    {isFullView && telegramHref && (
                        <a
                            href={telegramHref}
                            className={s.tgLink}
                            target={"_blank"}
                            rel={"noreferrer"}
                            aria-label={"Telegram"}
                        >
                            <FaTelegramPlane />
                        </a>
                    )}
                </div>

                {/*
                 * Место под кнопку резервируем всегда: если у одного игрока
                 * видео есть, а у другого нет, блоки должны оставаться
                 * одинаковой высоты и ники — на одном уровне.
                 */}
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
                    <span className={s.videoPlaceholder} aria-hidden />
                )}
            </div>
            {isRight && logo}
        </div>
    );
};
