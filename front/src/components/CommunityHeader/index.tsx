import { Avatar } from "@/components/Avatar";
import { Flex, Typography } from "antd";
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
    const { id } = useParams<{ id: string }>();
    const { currentData } = useGetCommunityByIdQuery({ communityId: id });
    const [updateCommunity] = useUpdateCommunityMutation();
    const [upload] = useUploadTournamentFileMutation();

    const { isOwner } = useIsSpaceOwner(id);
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
            communityId: currentData?.id || id,
            avatar_id: fileId,
        });
    };

    return (
        <div>
            <Flex align={"center"} gap={16}>
                <Avatar
                    url={avatar}
                    isPlaceholder={!hasAvatar}
                    uploadPhoto={isOwner ? uploadPhoto : undefined}
                    disabled={!isOwner}
                    deletePhoto={
                        canDeleteAvatar
                            ? () =>
                                  updateCommunity({
                                      communityId: currentData?.id || id,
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
                    {isOwner && (
                        <SettingsButton
                            href={`/space/settings/${id}/description`}
                        />
                    )}
                </div>
            </Flex>
        </div>
    );
};
