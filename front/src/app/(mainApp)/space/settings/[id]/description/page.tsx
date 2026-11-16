import { redirect } from "next/navigation";

/** Старый адрес раздела «Управление» → новый /space/{id}/settings. */
const OldSpaceSettingsDescriptionPage = ({
    params: { id },
}: {
    params: { id: string };
}) => {
    redirect(`/space/${id}/settings`);
};

export default OldSpaceSettingsDescriptionPage;
