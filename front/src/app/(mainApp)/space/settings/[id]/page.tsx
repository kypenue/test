import { redirect } from "next/navigation";

/**
 * У пространства одна вкладка настроек — «Управление». При заходе на
 * /space/settings/{id} сразу открываем её, чтобы владелец не видел пустую
 * страницу с сайдбаром.
 */
const Page = ({ params: { id } }: { params: { id: string } }) => {
    redirect(`/space/settings/${id}/description`);
};

export default Page;
