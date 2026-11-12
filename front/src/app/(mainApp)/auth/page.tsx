"use client";
import { IdcardOutlined, LoginOutlined } from "@ant-design/icons";
import { Tabs } from "antd";
import { LoginForm } from "@/components/LoginForm";
import { ProfileForm } from "@/components/ProfileForm";
import { useEffect, useState } from "react";
import { rememberReturnPath } from "@/shared/lib/authReturn";

const tabs = [
    {
        key: "auth",
        label: `Вход`,
        children: <LoginForm />,
        icon: <LoginOutlined />,
    },
    {
        key: "reg",
        label: `Регистрация`,
        children: <ProfileForm />,
        icon: <IdcardOutlined />,
    },
];

const AuthPage = () => {
    const [activeTab, setActiveTab] = useState(tabs[0].key);

    /*
     * Возврат после входа храним в sessionStorage, а из адресной строки
     * ?next= убираем. Пользователь видит чистый /auth, а после успешного
     * входа возвращается на исходную страницу.
     */
    useEffect(() => {
        const next = new URLSearchParams(window.location.search).get("next");
        if (!next) {
            return;
        }

        rememberReturnPath(next);
        window.history.replaceState(
            window.history.state,
            "",
            window.location.pathname + window.location.hash,
        );
    }, []);

    return (
        <div>
            <Tabs
                defaultActiveKey="auth"
                items={tabs}
                activeKey={activeTab}
                onChange={setActiveTab}
            />
        </div>
    );
};

export default AuthPage;