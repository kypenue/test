import type { UploadProps } from "antd";
import { App, Button, Form, Upload } from "antd";
import { Controller, useFormContext } from "react-hook-form";
import {
    DeleteOutlined,
    DiffOutlined,
    UploadOutlined,
} from "@ant-design/icons";
import { useUploadTournamentFileMutation } from "@/services/Files/files";
import { getStaticImage } from "@/shared/lib/getStaticImage";
import { useEffect, useState } from "react";
import s from "./UploadImage.module.scss";

const { Dragger } = Upload;

const MAX_FILE_SIZE_MB = 10;

const UNSUPPORTED_FORMAT_TEXT =
    "Неподдерживаемый формат файла. Загрузите изображение: JPG, PNG, WebP или GIF.";
const UPLOAD_ERROR_TEXT =
    "Не удалось загрузить изображение. Попробуйте ещё раз.";
const UPLOAD_SUCCESS_TEXT = "Изображение загружено";

interface UploadImageProps {
    name: string;
    label: string;
    /** Уже сохранённое изображение (например, при редактировании). */
    initialPreviewUrl?: string;
    /**
     * Внешнее управление превью.
     * undefined — показывать initialPreviewUrl, null — превью очищено,
     * строка — показать это изображение.
     */
    previewUrl?: string | null;
    /** Сообщает родителю id и URL загруженного/удалённого изображения. */
    onUploaded?: (id: number | null, previewUrl?: string) => void;
}

const UploadImage = ({
    name,
    label,
    initialPreviewUrl,
    previewUrl,
    onUploaded,
}: UploadImageProps) => {
    const { message } = App.useApp();
    const { setValue, control } = useFormContext();
    const [preview, setPreview] = useState<string | undefined>(
        initialPreviewUrl,
    );

    const [upload] = useUploadTournamentFileMutation();

    useEffect(() => {
        if (previewUrl === null) {
            setPreview(undefined);
            return;
        }
        if (previewUrl !== undefined) {
            setPreview(previewUrl);
            return;
        }
        if (initialPreviewUrl) {
            setPreview(initialPreviewUrl);
        }
    }, [previewUrl, initialPreviewUrl]);

    const handleCustomRequest: UploadProps["customRequest"] = (e) => {
        const { onSuccess, onError } = e;

        const formData = new FormData();
        formData.append("file", e.file);

        upload(formData)
            .then((res) => {
                if ("data" in res && res.data) {
                    const nextPreview = res.data.object_key
                        ? getStaticImage(res.data.object_key)
                        : URL.createObjectURL(e.file as File);
                    setValue(name, res.data.id, { shouldValidate: true });
                    setPreview(nextPreview);
                    onUploaded?.(res.data.id, nextPreview);
                    message.success(UPLOAD_SUCCESS_TEXT);
                    onSuccess && onSuccess("Ok");
                } else {
                    message.error(UPLOAD_ERROR_TEXT);
                    onError && onError(new Error(UPLOAD_ERROR_TEXT));
                }
            })
            .catch(() => {
                message.error(UPLOAD_ERROR_TEXT);
                onError && onError(new Error(UPLOAD_ERROR_TEXT));
            });
    };

    const handleRemove = () => {
        setValue(name, null, { shouldValidate: true, shouldDirty: true });
        setPreview(undefined);
        onUploaded?.(null);
        message.success("Изображение удалено");
    };

    const beforeUpload: UploadProps["beforeUpload"] = (file) => {
        if (!file.type.startsWith("image/")) {
            message.error(UNSUPPORTED_FORMAT_TEXT);
            return Upload.LIST_IGNORE;
        }
        if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
            message.error(
                `Файл слишком большой. Максимальный размер — ${MAX_FILE_SIZE_MB} МБ.`,
            );
            return Upload.LIST_IGNORE;
        }
        return true;
    };

    const uploadProps: UploadProps = {
        name: "file",
        accept: "image/*",
        maxCount: 1,
        showUploadList: false,
        beforeUpload,
        customRequest: handleCustomRequest,
    };

    return (
        <Controller
            control={control}
            name={name}
            render={({ field }) => (
                <Form.Item
                    layout="vertical"
                    label={label}
                    {...field}
                    style={{ marginBottom: 12 }}
                >
                    {preview ? (
                        <div className={s.previewWrapper}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={preview}
                                alt={label}
                                className={s.previewImage}
                            />
                            <div className={s.overlay}>
                                <div className={s.overlayActions}>
                                    <Upload {...uploadProps}>
                                        <Button
                                            icon={<UploadOutlined />}
                                            size={"small"}
                                        >
                                            Заменить
                                        </Button>
                                    </Upload>
                                    <Button
                                        danger
                                        size={"small"}
                                        icon={<DeleteOutlined />}
                                        onClick={handleRemove}
                                    >
                                        Удалить
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <Dragger {...uploadProps} className={s.dragger}>
                            <p className="ant-upload-drag-icon">
                                <DiffOutlined />
                            </p>
                            <p className="ant-upload-text">
                                Добавьте или перетащите изображение сюда
                            </p>
                        </Dragger>
                    )}
                </Form.Item>
            )}
        />
    );
};

export { UploadImage };
