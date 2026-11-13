import { useEffect, useState } from "react";
import { useLocalStorage } from "usehooks-ts";

export const useToken = () => {
    const [token, setToken, removeToken] = useLocalStorage("token", null, {
        deserializer: (v) => v,
        // На сервере localStorage нет: читаем токен только после монтирования,
        // иначе первый клиентский рендер разойдётся с серверной разметкой
        // (ошибки гидратации React #418/#423).
        initializeWithValue: false,
    });

    // До монтирования токен ещё не прочитан из localStorage. Компонентам,
    // которые по отсутствию токена принимают решение (например, редиректят
    // из настроек), нужно дождаться этого момента, иначе они увидят
    // «токена нет» и сработают раньше времени.
    const [isInitialized, setIsInitialized] = useState(false);
    useEffect(() => setIsInitialized(true), []);

    const isTokenAvailable = Boolean(token);
    return {
        token,
        setToken,
        removeToken,
        isTokenAvailable,
        isInitialized,
    };
};