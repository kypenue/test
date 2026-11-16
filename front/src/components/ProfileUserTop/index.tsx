import { Button, Col, Flex, Row, Skeleton, Typography } from "antd";
import { Avatar } from "@/components/Avatar";
import {
    useDeletePhotoMutation,
    useGetUserByIdQuery,
} from "@/services/User/user";
import { useUploadFileMutation } from "@/services/Files/files";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";
import { useIsCurrentUserState } from "@/shared/hooks/useIsCurrentUser";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import { useProfileParams } from "@/components/ProfilePage/ProfileContext";
import s from "./style.module.scss";
export const ProfileUserTop = () => {
    const { userId } = useProfileParams();
    const { xs } = useBreakpoint();
    const { isCurrentUser } = useIsCurrentUserState(userId);

    const { currentData, isLoading } = useGetUserByIdQuery(userId);
    const [upload] = useUploadFileMutation();
    const [deletePhoto] = useDeletePhotoMutation();

    // Аватар приходит вместе с пользователем. Если фото нет, показываем
    // общую заглушку проекта; своему профилю поверх неё доступна загрузка.
    const hasPhoto = !!currentData?.photo_url;
    const photoUrl = hasPhoto
        ? (currentData?.photo_url as string)
        : getStaticImage();

    return (
        <>
            {!currentData && isLoading && (
                <Row align={"middle"} gutter={[24, 24]}>
                    <Col>
                        <Skeleton.Avatar active size={100} />
                    </Col>
                    <Col>
                        <Skeleton.Input block active size={"large"} />
                    </Col>
                </Row>
            )}
            {currentData && (
                <Row
                    align={"middle"}
                    justify={"start"}
                    gutter={[24, 16]}
                >
                    <Col>
                        <Avatar
                            className={s.avatar}
                            uploadPhoto={upload}
                            deletePhoto={deletePhoto}
                            url={photoUrl}
                            isPlaceholder={!hasPhoto}
                            disabled={!isCurrentUser}
                        />
                    </Col>
                    <Col>
                        <Flex gap={8} align={"center"}>
                            <Typography.Title
                                className={s.username}
                                level={xs ? 3 : 2}
                                style={{ marginBottom: 0 }}
                            >
                                {currentData.username}
                            </Typography.Title>
                        </Flex>
                        <Typography.Paragraph
                            type={"secondary"}
                            style={{ margin: "4px 0 0" }}
                        >
                            {currentData.name} {currentData?.surname}
                        </Typography.Paragraph>
                        {isCurrentUser && (
                            <Button
                                className={s.panelButton}
                                href={"/panel"}
                                size={"middle"}
                                style={{ marginTop: 8 }}
                            >
                                Панель управления
                            </Button>
                        )}
                    </Col>
                </Row>
            )}
        </>
    );
};
