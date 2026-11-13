import { Avatar } from "@/components/Avatar";
import { Button, Flex, Typography } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import {
    useGetCommunityByIdQuery,
    useUpdateCommunityMutation,
} from "@/services/Communities/community";
import { useUploadTournamentFileMutation } from "@/services/Files/files";
import { useParams } from "next/navigation";
import { useIsSpaceOwner } from "@/shared/hooks/useIsSpaceOwner";
import { SettingsButton } from "@/components/SettingsButton";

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
    const [upload] = useUploadTournamentFileMutation();

    const { isOwner } = useIsSpaceOwner(slug);
    const canDeleteAvatar = isOwner && hasAvatar;

    const uploadPhoto = async (formData: FormData) => {
        const uploadResult = await upload(formData);
        if ("error" in uploadResult) {
            return uploadResult;
        }

        const fileId = uploadResult.data?.id;
        if (!fileId) {
            return {
                error: {
                    data: { detail: "Не удалось загрузить фото" },
                },
            };
        }

        return updateCommunity({
            communityId: currentData?.id || slug,
            avatar_id: fileId,
        });
    };

    return (
        <div>
            <Flex align={"center"} gap={16}>
                <Avatar
                    url={isOwner && !hasAvatar ? "" : avatar}
                    uploadPhoto={isOwner ? uploadPhoto : undefined}
                    disabled={!isOwner}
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
                    <Typography.Title
                        style={{ lineHeight: 1.1, marginBottom: 12 }}
                    >
                        {currentData?.title}
                    </Typography.Title>
                    <Flex gap={12} wrap>
                        <Button
                            href="/s"
                            icon={<ArrowLeftOutlined />}
                            size="large"
                        >
                            Назад
                        </Button>
                        {isOwner && (
                            <SettingsButton
                                href={`/s/settings/${slug}/description`}
                            />
                        )}
                    </Flex>
                </div>
            </Flex>
        </div>
    );
};
