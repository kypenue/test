import { Button, Col, Flex, Row, Skeleton, Typography } from "antd";
import { Avatar } from "@/components/Avatar";
import { ContentCard } from "@/components/ContentCard";
import { useParams } from "next/navigation";
import {
    useDeletePhotoMutation,
    useGetUserByIdQuery,
} from "@/services/User/user";
import { useUploadFileMutation } from "@/services/Files/files";
import useBreakpoint from "antd/es/grid/hooks/useBreakpoint";
import { useIsCurrentUserState } from "@/shared/hooks/useIsCurrentUser";
import { userMock } from "@/shared/constants/userMock";
import React, { useMemo } from "react";
import s from "./style.module.scss";
import { BiLogoTelegram } from "react-icons/bi";
export const ProfileUserTop = () => {
    const { userId } = useParams<{ userId: string }>();
    const { xs } = useBreakpoint();
    const { isCurrentUser, isResolved: isCurrentUserResolved } =
        useIsCurrentUserState(userId);

    const { currentData, isLoading } = useGetUserByIdQuery(userId);
    const [upload] = useUploadFileMutation();
    const [deletePhoto] = useDeletePhotoMutation();

    // Аватар приходит вместе с пользователем, отдельного запроса и его
    // состояния загрузки больше нет. Неавторизованному посетителю
    // /users/{id} отдаёт краткую схему без photo_url — для чужого
    // профиля остаётся заглушка, для своего — «загрузить фото».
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
        return userMock.avatar;
    }, [currentData?.photo_url, isCurrentUser, isCurrentUserResolved]);

    // @ts-ignore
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
                            /*
							 // @ts-ignore */
                            uploadPhoto={upload}
                            /*
							 // @ts-ignore */
                            deletePhoto={deletePhoto}
                            /*
							 // @ts-ignore */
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
                            <Button
                                size={"small"}
                                href={`https://t.me/${currentData.tg_login}`}
                                type={"link"}
                            >
                                <BiLogoTelegram />
                            </Button>
                        </Flex>
                        <Typography.Paragraph type={"secondary"}>
                            {currentData.name} {currentData?.surname}
                        </Typography.Paragraph>
                    </Col>
                </Row>
            )}
        </>
    );
};
