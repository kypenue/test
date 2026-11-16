import { Avatar } from "antd";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import s from "./style.module.scss";

export interface UserAvatarProps {
    /** Готовый URL фото с бэкенда. null/undefined — плейсхолдер. */
    photo?: string | null;
    size?: number | "small" | "default" | "large";
    className?: string;
}

/**
 * Единый аватар пользователя.
 *
 * Если фото нет, показываем общую заглушку проекта (tournament_bg.jpg) —
 * ту же, что используется для пространств без аватара. Так все списки
 * выглядят одинаково и не отличаются пустыми серыми кружками.
 */
export const UserAvatar = ({ photo, size = 32, className }: UserAvatarProps) => (
    <Avatar
        size={size}
        className={`${s.avatar} ${className ?? ""}`.trim()}
        src={photo || getStaticImage()}
    />
);
