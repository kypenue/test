import Link from "next/link";
import { SettingOutlined } from "@ant-design/icons";
import s from "./style.module.scss";

interface SettingsButtonProps {
    href: string;
    label?: string;
}

/**
 * Кнопка настроек в стиле остальных действий на сайте:
 * контурная иконка, полупрозрачный фон и тонкая граница.
 */
export const SettingsButton = ({
    href,
    label = "Настройки",
}: SettingsButtonProps) => (
    <Link href={href} className={s.button}>
        <SettingOutlined className={s.icon} />
        <span>{label}</span>
    </Link>
);
