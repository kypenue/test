import { Flex } from "antd";
import { PlatformIcon } from "@/components/PlatformIcon";
import { Participant } from "@/shared/types/models/Tournament";

interface AccountCellProps {
    account: Participant;
}

/** Игровой аккаунт одной строкой: логин и иконка платформы. */
export const AccountCell = ({ account }: AccountCellProps) => {
    return (
        <Flex align="center" gap={8} wrap="nowrap">
            <span>{account?.login}</span>
            <PlatformIcon
                platformName={account?.platform?.name ?? ""}
                size={20}
            />
        </Flex>
    );
};
