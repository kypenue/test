"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { buildAuthHref } from "@/shared/lib/authReturn";

/**
 * Ссылка на форму входа с возвратом на текущую страницу.
 *
 * На сервере window.location недоступен, а на клиенте уже есть. Если считать
 * адрес прямо в рендере, сервер отдаст «/auth», а гидратация — 
 * «/auth?next=...»: разметка разойдётся, React выдаст ошибку гидратации
 * (#418/#423) и страница может остаться на серверном скелетоне.
 *
 * Поэтому на сервере и на первом клиентском рендере отдаём стабильный
 * «/auth», а полный адрес подставляем после монтирования. К моменту клика
 * ссылка уже правильная.
 */
export const useAuthHref = (home = false): string => {
    const pathname = usePathname();
    const [href, setHref] = useState("/auth");

    useEffect(() => {
        setHref(buildAuthHref(home));
    }, [home, pathname]);

    return href;
};
