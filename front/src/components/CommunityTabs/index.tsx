import { Tabs } from "antd";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export interface CommunityTabsProps {
    id: string;
}

const tabs = [
    {
        key: "",
        label: "Главная",
    },
    {
        key: "about",
        label: "О нас",
        disabled: true,
    },
    {
        key: "tournaments",
        label: "Турниры",
        disabled: true,
    },
];

export const CommunityTabs = ({ id }: CommunityTabsProps) => {
    const pathname = usePathname();
    const router = useRouter();

    const [activeKey, setActiveKey] = useState("");

    const handleChange = (key: string) => {
        setActiveKey(key);
        router.replace(`/space/${id}/${key}`);
    };

    useEffect(() => {
        const regexp = new RegExp(`/${id}/([^/?#]+)`);
        const key = pathname.match(regexp);
        if (key) {
            setActiveKey(key[1]);
        }
    }, []);
    return <Tabs onChange={handleChange} items={tabs} activeKey={activeKey} />;
};
