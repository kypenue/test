import { Button, Col, Flex, Row, Skeleton, Typography } from "antd";
import { Avatar } from "@/components/Avatar";
import { ContentCard } from "@/components/ContentCard";
import {
    useDeletePhotoMutation,
    useGetUserByIdQuery,
} from "@/services/User/user";
import { useUploadFileMutation } from "@/services/Files/files";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";
import { useIsCurrentUserState } from "@/shared/hooks/useIsCurrentUser";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import React, { useMemo } from "react";
import { useProfileParams } from "@/components/ProfilePage/ProfileContext";
import s from "./style.module.scss";
export const ProfileUserTop = () => {
    const { userId } = useProfileParams();
    const { xs } = useBreakpoint();
    const { isCurrentUser, isResolved: isCurrentUserResolved } =
        useIsCurrentUserState(userId);

    const { currentData, isLoading } = useGetUserByIdQuery(userId);
    const [upload] = useUploadFileMutation();
    const [deletePhoto] = useDeletePhotoMutation();

    // Аватар приходит вместе с пользователем, отдельного запроса и его
    // состояния загрузки больше нет. Неавторизованному посетителю
    // /users/{id} отдаёт краткую схему без photo_url — для чужого
    // профиля остаётся общая заглушка, для своего — «загрузить фото».
    const photoUrl = useMemo(() => {
        if (currentData?.photo_url) {
            return currentData.photo_url;
        }
        if (isCurrentUser) {
            return "";
        }
        if (!isCurrentUserResolved) {
            // Свой аккаунт ещё грузится: не подставляем чужую заглушку.
            return "";
        }
        return getStaticImage();
    }, [currentData?.photo_url, isCurrentUser, isCurrentUserResolved]);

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
                    justify={xs ? "center" : "start"}
                    gutter={[24, 24]}
                >
                    <Col>
                        <Avatar
                            uploadPhoto={upload}
                            deletePhoto={deletePhoto}
                            url={photoUrl}
                            disabled={!isCurrentUser}
                        />
                    </Col>
                    <Col>
                        <Flex gap={8} align={"center"}>
                            <Typography.Title
                                className={s.username}
                                level={xs ? 3 : 2}
                            >
                                {currentData.username}
                            </Typography.Title>
                        </Flex>
                        <Typography.Paragraph type={"secondary"}>
                            {currentData.name} {currentData?.surname}
                        </Typography.Paragraph>
                        {isCurrentUser && (
                            <Button
                                className={s.panelButton}
                                href={"/panel"}
                                size={"middle"}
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
