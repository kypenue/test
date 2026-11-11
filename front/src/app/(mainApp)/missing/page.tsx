import { notFound } from "next/navigation";

/**
 * Адрес для честного HTTP 404 из клиентских сценариев
 * (например, когда в браузере нет ни cookie, ни токена).
 */
const MissingPage = () => {
    notFound();
};

export default MissingPage;
