import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import s from "./style.module.scss";

export interface UserAvatarProps {
    /** Готовый URL фото с бэкенда. null/undefined — плейсхолдер. */
    photo?: string | null;
    size?: number | "small" | "default" | "large";
    className?: string;
}

/**
 * Единый аватар пользователя: круглый, с фото или одинаковым
 * плейсхолдером (светлая иконка на полупрозрачном фоне). Используется
 * в меню профиля, выдаче ролей и выборе создателя турнира.
 */
export const UserAvatar = ({ photo, size = 32, className }: UserAvatarProps) => (
    <Avatar
        size={size}
        className={`${s.avatar} ${className ?? ""}`.trim()}
        src={photo || undefined}
        icon={!photo ? <UserOutlined /> : undefined}
    />
);
