"use client";

import "react-easy-crop/react-easy-crop.css";

import { App, Button, Modal, Slider, Upload, UploadFile, UploadProps } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { RcFile } from "antd/es/upload";
import Cropper from "react-easy-crop";
import type { Area, Point } from "react-easy-crop";
import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useToggle } from "usehooks-ts";
import { clsx } from "clsx";
import s from "./style.module.scss";
import { PhotoModel } from "@/shared/types/models/Photo";
import { getFilelist } from "@/shared/lib/getFilelist";
import { getBase64 } from "@/shared/lib/getBase64";

const ZOOM_INITIAL = 1;
const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.1;
const ROTATION_INITIAL = 0;
const ROTATION_MIN = -180;
const ROTATION_MAX = 180;
const ROTATION_STEP = 1;

/** Ограничение стороны готового аватара, чтобы не грузить мегабайты. */
const CROP_OUTPUT_SIZE = 512;

interface CropSource {
    file: RcFile;
    url: string;
    image: HTMLImageElement;
}

type PhotoMutationResult = {
    data?: unknown;
    error?: unknown;
};

export interface AvatarProps {
    url?: string | null | Array<PhotoModel>;
    uploadPhoto?: (photo: FormData) => Promise<PhotoMutationResult>;
    deletePhoto?: () => Promise<PhotoMutationResult>;
    uploadText?: ReactNode;
    deleteConfirmText?: string;
    className?: string;
    style?: object;
    disabled?: boolean;
    /**
     * Показывается заглушка вместо загруженного фото (например, обложка
     * пространства по умолчанию). У такой заглушки нет предпросмотра и
     * удаления: при наведении видна только кнопка «+» для загрузки.
     */
    isPlaceholder?: boolean;
}

const loadImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Не удалось открыть изображение"));
        image.src = url;
    });

const getErrorText = (error: unknown, fallback: string) => {
    if (!error || typeof error !== "object") {
        return fallback;
    }
    if ("data" in error) {
        const data = error.data;
        if (data && typeof data === "object") {
            const payload = data as {
                message?: unknown;
                detail?: unknown;
            };
            if (typeof payload.message === "string") {
                return payload.message;
            }
            if (typeof payload.detail === "string") {
                return payload.detail;
            }
            // FastAPI отдаёт 422 как массив объектов {type, loc, msg, ...}.
            if (Array.isArray(payload.detail)) {
                const first = payload.detail[0] as { msg?: unknown } | undefined;
                if (first && typeof first.msg === "string") {
                    return first.msg;
                }
            }
        }
        return fallback;
    }
    if ("message" in error && typeof error.message === "string") {
        return error.message;
    }
    return fallback;
};

export const Avatar = ({
    uploadText = (
        <span className={s.uploadPlus} aria-hidden>
            <PlusOutlined className={s.uploadPlusIcon} />
        </span>
    ),
    url,
    uploadPhoto,
    deletePhoto,
    deleteConfirmText,
    className,
    style,
    disabled,
    isPlaceholder = false,
}: AvatarProps) => {
    const { message, modal } = App.useApp();
    const [isOpen, toggle] = useToggle();
    const [previewImage, setPreviewImage] = useState<string>();
    const [filelist, setFilelist] = useState<UploadFile[]>([]);

    const [cropSource, setCropSource] = useState<CropSource | null>(null);
    const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(ZOOM_INITIAL);
    const [rotation, setRotation] = useState(ROTATION_INITIAL);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(
        null,
    );
    const [isUploading, setIsUploading] = useState(false);

    useEffect(() => {
        if (url) {
            const items = Array.isArray(url) ? url : [url];
            //@ts-ignore
            setFilelist(items.map(getFilelist));
        } else {
            setFilelist([]);
        }
    }, [url]);

    // Освобождаем blob-URL выбранного файла после закрытия окна кадрирования.
    useEffect(() => {
        const objectUrl = cropSource?.url;
        return () => {
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [cropSource]);

    const isCropDirty = useMemo(
        () =>
            Math.abs(zoom - ZOOM_INITIAL) > 0.001 ||
            rotation !== ROTATION_INITIAL ||
            Math.abs(crop.x) > 0.5 ||
            Math.abs(crop.y) > 0.5,
        [crop.x, crop.y, rotation, zoom],
    );

    const resetCrop = () => {
        setZoom(ZOOM_INITIAL);
        setRotation(ROTATION_INITIAL);
        setCrop({ x: 0, y: 0 });
    };

    const closeCrop = () => {
        setCropSource(null);
        setCroppedAreaPixels(null);
        resetCrop();
    };

    const onPreview = async (file: UploadFile) => {
        if (!file.url && !file.preview) {
            if (file.thumbUrl) {
                file.preview = file.thumbUrl;
            } else if (file.originFileObj) {
                file.preview = await getBase64(file.originFileObj as RcFile);
            }
        }
        setPreviewImage(file.url || file.preview || file.thumbUrl);
        toggle();
    };

    const beforeUpload = async (file: RcFile) => {
        if (!uploadPhoto) {
            return Upload.LIST_IGNORE;
        }

        const objectUrl = URL.createObjectURL(file);
        try {
            const image = await loadImage(objectUrl);
            setCrop({ x: 0, y: 0 });
            setZoom(ZOOM_INITIAL);
            setRotation(ROTATION_INITIAL);
            setCroppedAreaPixels(null);
            setCropSource({ file, url: objectUrl, image });
        } catch {
            URL.revokeObjectURL(objectUrl);
            message.error("Не удалось открыть изображение");
        }

        return Upload.LIST_IGNORE;
    };

    const createCroppedFile = useCallback(async (): Promise<File | null> => {
        if (!cropSource || !croppedAreaPixels) {
            return null;
        }

        const { image, file } = cropSource;
        const { width, height, x, y } = croppedAreaPixels;
        const scale = Math.min(
            1,
            CROP_OUTPUT_SIZE / Math.max(width, height),
        );
        const outputWidth = Math.max(1, Math.round(width * scale));
        const outputHeight = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = outputWidth;
        canvas.height = outputHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            return null;
        }

        if (rotation !== ROTATION_INITIAL) {
            const angle = (rotation * Math.PI) / 180;
            const sine = Math.abs(Math.sin(angle));
            const cosine = Math.abs(Math.cos(angle));
            const rotated = document.createElement("canvas");
            rotated.width = Math.round(
                image.naturalWidth * cosine + image.naturalHeight * sine,
            );
            rotated.height = Math.round(
                image.naturalHeight * cosine + image.naturalWidth * sine,
            );

            const rotatedCtx = rotated.getContext("2d");
            if (!rotatedCtx) {
                return null;
            }

            rotatedCtx.fillStyle = "#fff";
            rotatedCtx.fillRect(0, 0, rotated.width, rotated.height);
            rotatedCtx.translate(rotated.width / 2, rotated.height / 2);
            rotatedCtx.rotate(angle);
            rotatedCtx.translate(-rotated.width / 2, -rotated.height / 2);
            rotatedCtx.drawImage(
                image,
                (rotated.width - image.naturalWidth) / 2,
                (rotated.height - image.naturalHeight) / 2,
            );

            ctx.drawImage(
                rotated,
                x,
                y,
                width,
                height,
                0,
                0,
                outputWidth,
                outputHeight,
            );
        } else {
            ctx.drawImage(
                image,
                x,
                y,
                width,
                height,
                0,
                0,
                outputWidth,
                outputHeight,
            );
        }

        const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
        const blob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, mime, 0.92);
        });

        if (!blob) {
            return null;
        }

        return new File([blob], file.name, { type: mime });
    }, [cropSource, croppedAreaPixels, rotation]);

    const handleCropOk = async () => {
        if (!uploadPhoto) {
            closeCrop();
            return;
        }

        const croppedFile = await createCroppedFile();
        if (!croppedFile) {
            message.error("Не удалось подготовить изображение");
            return;
        }

        const previousFilelist = filelist;
        const optimisticFile: UploadFile = {
            uid: `crop-${Date.now()}`,
            name: croppedFile.name,
            status: "uploading",
            thumbUrl: URL.createObjectURL(croppedFile),
            originFileObj: croppedFile as RcFile,
        };
        setFilelist([optimisticFile]);
        setIsUploading(true);

        const formData = new FormData();
        formData.append("file", croppedFile);

        try {
            const res = await uploadPhoto(formData);
            if ("data" in res) {
                setFilelist([{ ...optimisticFile, status: "done" }]);
                closeCrop();
                message.success("Фото обновлено");
            } else {
                setFilelist(previousFilelist);
                message.error(
                    getErrorText(res.error, "Не удалось загрузить фото"),
                );
            }
        } catch {
            setFilelist(previousFilelist);
            message.error("Не удалось загрузить фото");
        } finally {
            setIsUploading(false);
        }
    };

    const runDelete = (file: UploadFile) => {
        if (!deletePhoto) {
            return;
        }

        const previousFilelist = filelist;
        setFilelist((items) => items.filter((item) => item.uid !== file.uid));

        deletePhoto()
            .then((res) => {
                if (res && "error" in res && res.error) {
                    setFilelist(previousFilelist);
                    message.error(
                        getErrorText(res.error, "Не удалось удалить фото"),
                    );
                }
            })
            .catch(() => {
                setFilelist(previousFilelist);
                message.error("Не удалось удалить фото");
            });
    };

    const handleRemove: UploadProps["onRemove"] = (file) => {
        if (!deletePhoto) {
            return false;
        }

        // Для удаления с подтверждением не даём Upload убрать элемент сразу:
        // сначала спрашиваем пользователя, а filelist чистим после «Удалить».
        if (deleteConfirmText) {
            modal.confirm({
                title: deleteConfirmText,
                okText: "Удалить",
                okButtonProps: { danger: true },
                cancelText: "Отмена",
                onOk: () => runDelete(file),
            });
            return false;
        }

        runDelete(file);
        return true;
    };

    const handleOnChange: UploadProps["onChange"] = (e) => {
        setFilelist(e.fileList);
    };

    return (
        <div className={clsx(s.root, className)} style={style}>
            <Upload
                fileList={filelist}
                accept=".png, .jpg, .jpeg"
                onChange={handleOnChange}
                onRemove={handleRemove}
                className={s.upload}
                beforeUpload={beforeUpload}
                name="file"
                maxCount={1}
                onPreview={onPreview}
                disabled={disabled}
                openFileDialogOnClick={!!uploadPhoto && !disabled}
                listType="picture-circle"
                showUploadList={
                    isPlaceholder
                        ? false
                        : {
                              showRemoveIcon: !!deletePhoto && !disabled,
                              showPreviewIcon: true,
                          }
                }
            >
                {isPlaceholder
                    ? (
                          <div className={s.placeholder}>
                              {typeof url === "string" && url && (
                                  <img
                                      src={url}
                                      alt=""
                                      className={s.placeholderImage}
                                  />
                              )}
                              {!!uploadPhoto && !disabled && (
                                  <span
                                      className={s.placeholderOverlay}
                                      aria-hidden
                                  >
                                      <PlusOutlined
                                          className={s.placeholderPlus}
                                      />
                                  </span>
                              )}
                          </div>
                      )
                    : !filelist?.length && uploadPhoto && uploadText}
            </Upload>

            <Modal
                open={!!cropSource}
                title="Предпросмотр"
                okText="Сохранить"
                cancelText="Отмена"
                confirmLoading={isUploading}
                maskClosable={false}
                destroyOnClose
                width={520}
                onCancel={isUploading ? undefined : closeCrop}
                onOk={handleCropOk}
            >
                <div className={s.cropArea}>
                    {cropSource && (
                        <Cropper
                            image={cropSource.url}
                            crop={crop}
                            zoom={zoom}
                            rotation={rotation}
                            aspect={1}
                            minZoom={ZOOM_MIN}
                            maxZoom={ZOOM_MAX}
                            showGrid
                            onCropChange={setCrop}
                            onZoomChange={setZoom}
                            onRotationChange={setRotation}
                            onCropComplete={(_, areaPixels) =>
                                setCroppedAreaPixels(areaPixels)
                            }
                        />
                    )}
                </div>
                <div className={s.cropControls}>
                    <div className={s.cropRow}>
                        <span className={s.cropLabel}>Масштаб</span>
                        <Slider
                            className={s.cropSlider}
                            min={ZOOM_MIN}
                            max={ZOOM_MAX}
                            step={ZOOM_STEP}
                            value={zoom}
                            onChange={setZoom}
                        />
                    </div>
                    <div className={s.cropRow}>
                        <span className={s.cropLabel}>Поворот</span>
                        <Slider
                            className={s.cropSlider}
                            min={ROTATION_MIN}
                            max={ROTATION_MAX}
                            step={ROTATION_STEP}
                            value={rotation}
                            onChange={setRotation}
                        />
                    </div>
                    <div className={s.cropFooter}>
                        <Button
                            className={s.resetButton}
                            disabled={!isCropDirty}
                            onClick={resetCrop}
                        >
                            Сброс
                        </Button>
                    </div>
                </div>
            </Modal>

            <Modal
                open={isOpen}
                title="Просмотр"
                footer={null}
                onCancel={toggle}
            >
                <img
                    alt="Аватар"
                    style={{ width: "100%" }}
                    src={previewImage}
                />
            </Modal>
        </div>
    );
};
