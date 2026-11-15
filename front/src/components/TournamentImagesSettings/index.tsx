"use client";

import { App, Button, Col, Form, Row, Typography } from "antd";
import { FormProvider, useForm } from "react-hook-form";
import { useEffect } from "react";
import { ContentCard } from "@/components/ContentCard";
import { UploadImage } from "@/components/ReglamentForm/UploadImage";
import { useSetTournamentReglamentMutation } from "@/services/Tournament/tournament";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import { FileModel } from "@/services/Files/file.model";

interface TournamentImagesValues {
    cover_image_id: number | null;
    header_image_id: number | null;
}

interface TournamentImagesSettingsProps {
    tournamentId: number;
    coverImage?: FileModel | null;
    headerImage?: FileModel | null;
}

/**
 * Обложка и шапка турнира. Раньше эти поля были в «Описании», но к
 * оформлению они отношения не имеют: перенесли в «Управление».
 */
export const TournamentImagesSettings = ({
    tournamentId,
    coverImage,
    headerImage,
}: TournamentImagesSettingsProps) => {
    const { message } = App.useApp();
    const [update, { isLoading }] = useSetTournamentReglamentMutation();

    const form = useForm<TournamentImagesValues>({
        defaultValues: {
            cover_image_id: coverImage?.id ?? null,
            header_image_id: headerImage?.id ?? null,
        },
    });

    const { handleSubmit, reset } = form;

    useEffect(() => {
        reset({
            cover_image_id: coverImage?.id ?? null,
            header_image_id: headerImage?.id ?? null,
        });
    }, [coverImage?.id, headerImage?.id, reset]);

    const onSubmit = (values: TournamentImagesValues) => {
        const cover = values.cover_image_id ?? null;
        const header = values.header_image_id ?? null;

        update({
            id: tournamentId,
            cover_image_id: cover,
            // Если отдельная шапка не загружена, показываем в ней обложку.
            header_image_id: header ?? cover,
        }).then((res) => {
            if ("data" in res) {
                message.success("Изменения сохранены");
            }
            if ("error" in res && res.error) {
                getErrorMessage(res.error, message);
            }
        });
    };

    return (
        <ContentCard title="Шапка турнира">
            <FormProvider {...form}>
                <form onSubmit={handleSubmit(onSubmit)}>
                    <Row gutter={[16, 0]}>
                        <Col xs={24} md={12}>
                            <UploadImage
                                name="cover_image_id"
                                label="Обложка турнира"
                                initialPreviewUrl={
                                    coverImage?.object_key
                                        ? getStaticImage(coverImage.object_key)
                                        : undefined
                                }
                            />
                        </Col>
                        <Col xs={24} md={12}>
                            <UploadImage
                                name="header_image_id"
                                label="Шапка турнира"
                                initialPreviewUrl={
                                    headerImage?.object_key
                                        ? getStaticImage(headerImage.object_key)
                                        : undefined
                                }
                            />
                        </Col>
                    </Row>
                    <Typography.Paragraph type="secondary">
                        Если шапка не загружена, на странице турнира будет
                        показана обложка.
                    </Typography.Paragraph>
                    <Form.Item>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={isLoading}
                        >
                            Сохранить
                        </Button>
                    </Form.Item>
                </form>
            </FormProvider>
        </ContentCard>
    );
};
