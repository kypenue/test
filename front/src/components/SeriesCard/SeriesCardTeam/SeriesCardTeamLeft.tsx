import { Button } from "antd";
import { clsx } from "clsx";
import s from "@/components/SeriesCard/SeriesCard.module.scss";
import { TeamLogo } from "@/components/TournamentPlaying/TeamLogo";
import { PlatformIcon } from "@/components/PlatformIcon";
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
}

const getTelegramHref = (login?: string | null) => {
    if (!login) {
        return "";
    }
    return `https://t.me/${login.startsWith("@") ? login.substring(1) : login}`;
};

/**
 * Карточка игрока: сверху ник на сайте, посередине игровой аккаунт,
 * снизу имя и фамилия. Кнопка «Видео» оформлена как обычная кнопка
 * Ant Design (как «Назад» на странице пространства).
 */
export const SeriesCardTeamLeft = ({
    isMobile,
    playerAccount,
    team,
    isFullView,
    videoLink,
}: SeriesCardTeamProps) => {
    const user = playerAccount.user;
    const fullName = [user.name, user.surname].filter(Boolean).join(" ");
    const telegramHref = getTelegramHref(user.tg_login);

    return (
        <div className={clsx(s.userCard, { [s.column]: isMobile })}>
            {(team || playerAccount.team) && (
                <div className={s.teamLogo}>
                    <TeamLogo
                        size={60}
                        team={playerAccount.team ? playerAccount.team : team!}
                    />
                </div>
            )}
            <div
                id={`user-${user.id?.toString()}`}
                className={s.playerInfo}
            >
                <Link
                    href={`/account/${user.id}`}
                    className={s.siteNick}
                >
                    {user.username}
                </Link>

                <div className={s.gameAccount}>
                    <PlatformIcon
                        fill={"white"}
                        size={isMobile ? 14 : 16}
                        platformName={playerAccount?.platform?.name ?? ""}
                    />
                    <span className={s.gameLogin}>{playerAccount.login}</span>
                </div>

                <div className={s.realName}>
                    {fullName}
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

                {videoLink && (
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
                )}
            </div>
        </div>
    );
};
