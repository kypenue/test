import { notFound } from "next/navigation";

/**
 * Глобальный 404 для несуществующих адресов.
 *
 * В Next 14 при нескольких root layout (route groups) файл `app/not-found.tsx`
 * не работает без общего root layout. Поэтому ловим все unmatched-адреса
 * внутри основной группы и отдаём оформленную 404 через ближайший
 * `(mainApp)/not-found.tsx`.
 */
const NotFoundCatchAll = () => {
    notFound();
};

export default NotFoundCatchAll;
