import { CheckCircleOutlined } from "@ant-design/icons";
import type { CSSProperties } from "react";

interface CheckCircleIconProps {
    size?: number;
    color?: string;
    className?: string;
    style?: CSSProperties;
}

export const CheckCircleIcon = ({
    size = 18,
    color = "#52c41a",
    className,
    style,
}: CheckCircleIconProps) => (
    <CheckCircleOutlined
        className={className}
        style={{ color, fontSize: size, ...style }}
        aria-label="Подтверждено"
    />
);
