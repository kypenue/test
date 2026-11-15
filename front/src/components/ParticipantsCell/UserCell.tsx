import Link from "next/link";
import { ParticipantAccountUser } from "@/shared/types/models/Tournament";
import s from "./style.module.scss";

interface UserCellProps {
    user: ParticipantAccountUser;
}

/**
 * Пользователь в настройках участников: сверху никнейм на сайте
 * (он же ссылка на профиль), снизу — имя и фамилия.
 */
export const UserCell = ({ user }: UserCellProps) => {
    return (
        <>
            <Link href={`/${user.username}`} className={s.nickname}>
                {user.username}
            </Link>
            <br />
            <span className={s.realName}>
                {user?.name}&nbsp;{user?.surname}
            </span>
        </>
    );
};
