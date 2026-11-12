"use client";
import {
    useDeleteCommunityMutation,
    useGetCommunityByIdQuery,
    useUpdateCommunityMutation,
} from "@/services/Communities/community";
import { UploadImage } from "@/components/ReglamentForm/UploadImage";
import { FormProvider, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { spaceSchema } from "@/shared/validation/spaceSchema";
import { App, Button, Divider, Form, Typography } from "antd";
import { useMemo } from "react";
import { UpdateCommunityArgs } from "@/services/Communities/community.model";
import { useRouter } from "next/navigation";
import { useGetTournamentsQuery } from "@/services/Tournament/tournament";
import { getErrorMessage } from "@/shared/lib/getErrorMessage";

const Page = ({ params: { slug } }: { params: { slug: string } }) => {
    const [update] = useUpdateCommunityMutation();
    const [deleteCommunity, { isLoading: isDeleting }] =
        useDeleteCommunityMutation();
    const { currentData: community } = useGetCommunityByIdQuery({
        communityId: slug,
    });
    const { data: communityTournaments } = useGetTournamentsQuery(
        {
            community_id: community?.id,
            page: 1,
            per_page: 1,
        },
        { skip: !community?.id },
    );
    const { message, modal } = App.useApp();
    const router = useRouter();

    const tournamentsCount = communityTournaments?.total_count ?? 0;

    const defaultValues: UpdateCommunityArgs = useMemo(() => {
        if (!community) {
            return {
                slug,
                communityId: slug,
            };
        }
        return {
            slug,
            communityId: community.id,
            title: community.title,
            description: community.description,
            header_id: community.header?.id,
            avatar_id: community.avatar?.id,
            game_ids: community.games.map((game) => game.id),
            social_links: community.social_links,
        };
    }, [community, slug]);

    const form = useForm<UpdateCommunityArgs>({
        resolver: yupResolver(spaceSchema),
        mode: "onBlur",
        reValidateMode: "onChange",
        defaultValues: defaultValues,
    });

    const { handleSubmit, watch } = form;

    const onSubmit = (data: UpdateCommunityArgs) => {
        update(data)
            .then((res) => {
                console.log(res);
                if ("data" in res && res.data) {
                    message.success("Изменения сохранены");
                }
                if ("error" in res && res.error) {
                    message.error("Произошла ошибка");
                }
            })
            .catch((err) => {
                console.log(err);
                message.error("Произошла ошибка");
            });
    };

    const onClick = () => {
        onSubmit({
            ...watch(),
        });
    };

    const handleDelete = () => {
        modal.confirm({
            title: "Удалить пространство?",
            content: (
                <div>
                    <p>
                        Пространство «{community?.title}» будет удалено без
                        возможности восстановления.
                    </p>
                    {tournamentsCount > 0 && (
                        <p style={{ color: "#faad14", marginBottom: 0 }}>
                            Внимание: в пространстве есть турниры (
                            {tournamentsCount}). Они <b>НЕ будут удалены</b> —
                            мы только отвяжем их от пространства.
                        </p>
                    )}
                </div>
            ),
            okText: "Удалить",
            okButtonProps: { danger: true },
            cancelText: "Отмена",
            onOk: () =>
                deleteCommunity({
                    communityId: community?.id || slug,
                }).then((res) => {
                    if ("data" in res) {
                        message.success("Пространство удалено");
                        router.push("/s");
                    }
                    if ("error" in res && res.error) {
                        getErrorMessage(res.error, message);
                    }
                }),
        });
    };

    return (
        <>
            <FormProvider {...form}>
                <form onSubmit={handleSubmit(onSubmit)}>
                    <UploadImage
                        name="header_id"
                        label="Обложка пространства"
                    />
                    <UploadImage
                        name="avatar_id"
                        label="Аватар пространства"
                    />

                    <Form.Item layout="vertical">
                        <Button
                            type="primary"
                            htmlType="submit"
                            block
                            onClick={onClick}
                        >
                            Сохранить
                        </Button>
                    </Form.Item>
                </form>
            </FormProvider>

            <Divider />
            <Typography.Title level={5}>Удаление пространства</Typography.Title>
            <Typography.Paragraph type="secondary">
                {tournamentsCount > 0
                    ? `В пространстве есть турниры (${tournamentsCount}). При удалении они останутся и будут отвязаны от пространства.`
                    : "Пространство будет удалено без возможности восстановления."}
            </Typography.Paragraph>
            <Button danger onClick={handleDelete} loading={isDeleting}>
                Удалить пространство
            </Button>
        </>
    );
};

export default Page;
