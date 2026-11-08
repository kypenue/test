import { Flex, Typography } from "antd";
import Link from "next/link";
import { ReactNode } from "react";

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

/**
 * Плашка «необходимо авторизоваться».
 *
 * Этапы турнира (плашки) для неавторизованных скрыты, а над плашкой уже
 * отрисована линия разграничения вкладок. Плашка занимает оставшуюся высоту
 * контейнера и центрирует текст и по горизонтали, и по вертикали, поэтому
 * находится ровно посередине между линией разграничения и нижней границей.
 */
export const AuthRequiredPrompt = ({
    text,
    linkText = "авторизоваться",
    after = ".",
    onLinkClick,
    children,
}: AuthRequiredPromptProps) => {
    return (
        <Flex
            vertical
            align="center"
            justify="center"
            gap={16}
            style={{ minHeight: "100%", padding: "40px 0", textAlign: "center" }}
        >
            <Typography.Paragraph style={{ margin: 0 }}>
                {text}{" "}
                <Link href="/auth" onClick={onLinkClick}>
                    {linkText}
                </Link>
                {after}
            </Typography.Paragraph>
            {children}
        </Flex>
    );
};
