import { App, Button, Form, Input, Modal, Tooltip } from "antd";
import { LinkOutlined } from "@ant-design/icons";
import { useEditorRef } from "@platejs/core/react";
import { useLinkToolbarButtonState } from "@platejs/link/react";
import { KEYS, type TElement } from "platejs";
import { unwrapLink, upsertLink } from "@platejs/link";
import { useState } from "react";

type Selection = NonNullable<
    ReturnType<typeof useEditorRef>["selection"]
>;

const normalizeUrl = (value: string) => {
    const url = value.trim();
    if (!url) {
        return "";
    }
    if (
        /^(https?:|mailto:|tel:)/i.test(url) ||
        url.startsWith("/") ||
        url.startsWith("#")
    ) {
        return url;
    }
    return `https://${url}`;
};

export const LinkButton = () => {
    const editor = useEditorRef();
    const { message } = App.useApp();
    const linkState = useLinkToolbarButtonState();

    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState("");
    const [text, setText] = useState("");
    const [selection, setSelection] = useState<Selection | null>(null);
    const [isEditing, setIsEditing] = useState(false);

    const handleOpen = () => {
        const currentSelection = editor.selection;
        setSelection(currentSelection ?? null);

        let nextUrl = "";
        let nextText = "";
        let editing = false;

        if (currentSelection) {
            const linkEntry = editor.api.above({
                at: currentSelection,
                match: { type: editor.getType(KEYS.link) },
            });

            if (linkEntry) {
                editing = true;
                nextUrl = (linkEntry[0] as TElement & { url?: string }).url ?? "";
                nextText = editor.api.string(linkEntry[1]);
            } else {
                // Для свёрнутого выделения вернёт пустую строку.
                nextText = editor.api.string(currentSelection);
            }
        }

        setUrl(nextUrl);
        setText(nextText);
        setIsEditing(editing);
        setOpen(true);
    };

    const handleApply = () => {
        const normalizedUrl = normalizeUrl(url);

        if (!normalizedUrl) {
            message.warning("Укажите ссылку");
            return;
        }

        if (!selection) {
            message.warning("Сначала выделите текст в редакторе");
            return;
        }

        editor.tf.select(selection);

        const applied = upsertLink(editor, {
            url: normalizedUrl,
            text: text.trim() || undefined,
        });

        if (!applied) {
            message.error("Некорректная ссылка");
            return;
        }

        editor.tf.focus();
        setOpen(false);
    };

    const handleRemove = () => {
        if (!selection) {
            return;
        }

        editor.tf.select(selection);
        unwrapLink(editor);
        editor.tf.focus();
        setOpen(false);
    };

    return (
        <>
            <Tooltip title="Ссылка">
                <Button
                    type={linkState.pressed ? "primary" : "default"}
                    icon={<LinkOutlined />}
                    onClick={handleOpen}
                />
            </Tooltip>
            <Modal
                title={isEditing ? "Изменить ссылку" : "Добавить ссылку"}
                open={open}
                onCancel={() => setOpen(false)}
                destroyOnClose
                footer={[
                    isEditing && (
                        <Button key="remove" danger onClick={handleRemove}>
                            Удалить ссылку
                        </Button>
                    ),
                    <Button key="cancel" onClick={() => setOpen(false)}>
                        Отмена
                    </Button>,
                    <Button key="apply" type="primary" onClick={handleApply}>
                        Применить
                    </Button>,
                ]}
            >
                <Form layout="vertical">
                    <Form.Item label="Адрес ссылки">
                        <Input
                            autoFocus
                            value={url}
                            onChange={(event) => setUrl(event.target.value)}
                            onPressEnter={handleApply}
                            placeholder="https://example.com"
                        />
                    </Form.Item>
                    <Form.Item label="Текст ссылки">
                        <Input
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                            onPressEnter={handleApply}
                            placeholder="Текст, который будет ссылкой"
                        />
                    </Form.Item>
                </Form>
            </Modal>
        </>
    );
};
