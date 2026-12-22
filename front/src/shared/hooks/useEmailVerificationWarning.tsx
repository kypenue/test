"use client";

import { App } from "antd";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

/**
 * Предупреждение о неподтверждённом email.
 *
 * Показывается при попытке перейти к созданию турнира: саму страницу
 * создания тоже закрывает проверка в её layout, а здесь мы не даём уйти
 * с текущей страницы и сразу объясняем, что нужно сделать.
 */
export const useEmailVerificationWarning = () => {
    const { modal } = App.useApp();
    const router = useRouter();

    return useCallback(() => {
        modal.warning({
            title: "Подтвердите email",
            content: (
                <>
                    Чтобы создать турнир, сначала подтвердите адрес электронной
                    почты.
                </>
            ),
            okText: "Подтвердить email",
            onOk: () => router.push("/auth/verify"),
        });
    }, [modal, router]);
};
