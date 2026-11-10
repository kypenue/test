import { Avatar } from "@/components/Avatar";
import { Flex, Typography } from "antd";
import {
    useGetCommunityByIdQuery,
    useUpdateCommunityMutation,
} from "@/services/Communities/community";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useIsSpaceOwner } from "@/shared/hooks/useIsSpaceOwner";

export interface CommunityHeaderProps {
    avatar: string;
    hasAvatar?: boolean;
}

export const CommunityHeader = ({
    avatar,
    hasAvatar = false,
}: CommunityHeaderProps) => {
    const { slug } = useParams<{ slug: string }>();
    const { currentData } = useGetCommunityByIdQuery({ communityId: slug });
    const [updateCommunity] = useUpdateCommunityMutation();

    const { isOwner } = useIsSpaceOwner(slug);
    const canDeleteAvatar = isOwner && hasAvatar;

    return (
        <div>
            <Flex align={"center"} gap={16}>
                <Avatar
                    url={avatar}
                    disabled={!canDeleteAvatar}
                    deletePhoto={
                        canDeleteAvatar
                            ? () =>
                                  updateCommunity({
                                      communityId: currentData?.id || slug,
                                      avatar_id: null,
                                  })
                            : undefined
                    }
                    deleteConfirmText="Удалить аватар пространства?"
                />
                <div>
                    <Typography.Title style={{ lineHeight: 0.5 }}>
                        {currentData?.title}
                    </Typography.Title>
                    {isOwner && (
                        <Link href={`/s/settings/${slug}/`}>
                            Настройка пространства
                        </Link>
                    )}
                </div>
            </Flex>
        </div>
    );
};
