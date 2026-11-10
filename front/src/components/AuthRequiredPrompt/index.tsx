import { Flex, Typography } from "antd";
import Link from "next/link";
import { ReactNode } from "react";
import { useAuthHref } from "@/shared/hooks/useAuthHref";

interface AuthRequiredPromptProps {
    /** Text shown before the link. */
    text: string;
    /** Text of the link itself (defaults to «авторизоваться»). */
    linkText?: string;
    /** Optional text shown after the link. */
    after?: string;
    /** Called on the link click (e.g. to remember the requested tab). */
    onLinkClick?: () => void;
    /** Extra content rendered below the sentence. */
    children?: ReactNode;
}

/** Минимальная высота области под вкладкой: на телефоне плашки этапов
 * занимают больше места, поэтому без неё высота карточки была бы разной
 * в «Участниках» и в «Турнирной сетке». */
const CONTENT_MIN_HEIGHT = 240;

/**
 * Плашка «необходимо авторизоваться».
 *
 * Занимает всю область вкладки — от линии разграничения вкладок до нижней
 * границы карточки — и центрирует текст и по горизонтали, и по вертикали.
 * Так плашка стоит ровно посередине между линией вкладок и нижней границей
 * и выглядит одинаково во всех вкладках на любых экранах.
 */
export const AuthRequiredPrompt = ({
    text,
    linkText = "авторизоваться",
    after = ".",
    onLinkClick,
    children,
}: AuthRequiredPromptProps) => {
    const authHref = useAuthHref();

    return (
        <Flex
            vertical
            align="center"
            justify="center"
            gap={16}
            style={{
                minHeight: CONTENT_MIN_HEIGHT,
                padding: "40px 0",
                textAlign: "center",
            }}
        >
            <Typography.Paragraph style={{ margin: 0 }}>
                {text}{" "}
                <Link href={authHref} onClick={onLinkClick}>
                    {linkText}
                </Link>
                {after}
            </Typography.Paragraph>
            {children}
        </Flex>
    );
};
