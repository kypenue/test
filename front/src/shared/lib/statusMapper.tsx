import type { ReactNode } from "react";
import { CheckCircleIcon } from "@/components/CheckCircleIcon";

export const EMOJI_REG_STATUS: Record<number, ReactNode> = {
    1: "🕒",
    2: "⛔",
    3: <CheckCircleIcon />,
    4: "",
};

export const COLOR_REG_STATUS = {
    1: "gray",
    2: "red",
    3: "green",
    4: "",
};

export const STATUS_REG_TEXT = {
    1: "Ожидает подтверждения",
    2: "Отклонен",
    3: "Участник",
    4: "",
};
