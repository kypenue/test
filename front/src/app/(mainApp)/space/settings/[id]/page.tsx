import { redirect } from "next/navigation";

/** Старый адрес настроек пространства → новый /space/{id}/settings. */
const OldSpaceSettingsPage = ({ params: { id } }: { params: { id: string } }) => {
    redirect(`/space/${id}/settings`);
};

export default OldSpaceSettingsPage;
