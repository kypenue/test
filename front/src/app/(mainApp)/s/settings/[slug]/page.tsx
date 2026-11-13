import { redirect } from "next/navigation";

/**
 * У пространства одна вкладка настроек — «Управление». При заходе на
 * /s/settings/{slug} сразу открываем её, чтобы владелец не видел пустую
 * страницу с сайдбаром.
 */
const Page = ({ params: { slug } }: { params: { slug: string } }) => {
    redirect(`/s/settings/${slug}/description`);
};

export default Page;
