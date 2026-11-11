import { useLocalStorage } from "usehooks-ts";

export const useToken = () => {
    const [token, setToken, removeToken] = useLocalStorage("token", null, {
        deserializer: (v) => v,
        // На сервере localStorage нет: читаем токен только после монтирования,
        // иначе первый клиентский рендер разойдётся с серверной разметкой
        // (ошибки гидратации React #418/#423).
        initializeWithValue: false,
    });

    const isTokenAvailable = Boolean(token);
    return {
        token,
        setToken,
        removeToken,
        isTokenAvailable,
    };
};