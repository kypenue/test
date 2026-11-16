import { Flex, Tooltip } from "antd";
import Link from "next/link";
import s from "../style.module.scss";
import { motion } from "framer-motion";
import { UserAvatar } from "@/components/UserAvatar";

export interface ParticipantProps {
    userId?: number;
    username?: string;
    photo?: string;
    login?: string;
    onSupport?: () => void;
    isSupported?: boolean;
    isButtonDisabled?: boolean;
    isBetAllowed: boolean;
}

export const Participant = ({
    userId,
    username,
    photo,
    login,
    onSupport,
    isSupported = false,
    isButtonDisabled = false,
    isBetAllowed,
}: ParticipantProps) => {
    
    const buttonVariants = {
        tap: {
            scale: isButtonDisabled || isSupported ? 1 : 0.95,
        },
        supported: {
            scale: 1.2,
            transition: { duration: 0.3 },
        },
    };

    const handleOnSupport = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (!isSupported && !isButtonDisabled) {
            onSupport?.();
        }
    };

    return (
        <Flex justify={"space-between"} align={"center"}>
            <Link
                href={username ? `/${username}` : `/user/${userId}`}
                className={s.avatar}
                onClick={(event) => {
                    // Внутри заголовка Collapse клик по нику иначе ещё и
                    // раскрывает/сворачивает список матчей.
                    event.stopPropagation();
                }}
            >
                <UserAvatar photo={photo} size={24} />{" "}
                {username ?? login}
            </Link>
            {isBetAllowed && <Tooltip title={!isSupported && !isButtonDisabled ? '💪 Поддержать' : ''}>
                <motion.div
                    initial={isSupported ? "supported" : {}}
                    animate={isSupported ? "supported" : {}}
                    whileTap="tap"
                    variants={buttonVariants}
                >
                    <button 
                        className={`${s.supportButton} ${isSupported ? s.supportedButton : ""}`}
                        onClick={handleOnSupport}
                        disabled={isButtonDisabled}
                        type="button"
                    >
                        ⌃
                    </button>
                </motion.div>
            </Tooltip>}
        </Flex>
    );
};
