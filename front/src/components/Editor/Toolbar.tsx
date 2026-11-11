import { Space } from "antd";
import {
    BoldOutlined,
    ItalicOutlined,
    OrderedListOutlined,
    UnderlineOutlined,
    UnorderedListOutlined,
} from "@ant-design/icons";
import { TextStyleButton } from "@/components/Editor/ui/TextStyleButton";
import { BlockTypeButton } from "@/components/Editor/ui/BlockTypeButton";
import { HistoryButton } from "@/components/Editor/ui/HistoryButton";
import { AlignItem } from "@/components/Editor/ui/AlignItem/AlignItem";
import { ListButton } from "@/components/Editor/ui/ListButton";
import { LinkButton } from "@/components/Editor/ui/LinkButton";

import s from "@/components/Editor/Editor.module.css";

export const Toolbar = () => {
    return (
        <div className={s.toolbar}>
            <Space.Compact>
                <HistoryButton historyType={"undo"} />
                <HistoryButton historyType={"redo"} />
                <BlockTypeButton />
                <AlignItem />
                <ListButton
                    tooltipText={"Ненумерованный список"}
                    nodeType={"ul"}
                    icon={<UnorderedListOutlined />}
                />
                <ListButton
                    tooltipText={"Нумерованный список"}
                    nodeType={"ol"}
                    icon={<OrderedListOutlined />}
                />
                <TextStyleButton
                    tooltipText={"Полужирный"}
                    icon={<BoldOutlined />}
                    nodeType={"bold"}
                />
                <TextStyleButton
                    tooltipText={"Курсив"}
                    icon={<ItalicOutlined />}
                    nodeType={"italic"}
                />
                <TextStyleButton
                    tooltipText={"Подчеркнутый"}
                    icon={<UnderlineOutlined />}
                    nodeType={"underline"}
                />
                <LinkButton />
            </Space.Compact>
        </div>
    );
};
