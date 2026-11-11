import {
    FormatPainterOutlined,
    MessageOutlined,
    SmileOutlined,
    TeamOutlined,
    ToolOutlined,
    UsergroupAddOutlined,
} from "@ant-design/icons";

// Порядок пунктов боковой панели настроек турнира.
// «Свернуть» добавляется отдельно в layout: он не ведёт на страницу.
export const menuItems = [
    {
        key: "",
        icon: <ToolOutlined />,
        label: "Управление",
    },
    {
        key: "description",
        icon: <FormatPainterOutlined />,
        label: "Описание",
    },
    {
        key: "participants",
        icon: <UsergroupAddOutlined />,
        label: "Участники",
    },
    {
        key: "teams",
        icon: <TeamOutlined />,
        label: "Команды",
    },
    {
        key: "moderators",
        icon: <SmileOutlined />,
        label: "Модераторы",
    },
    {
        key: "complains",
        icon: <MessageOutlined />,
        label: "Жалобы",
    },
];
