"use client";

import { ProfilePage } from "@/components/ProfilePage";

/**
 * Публичный профиль по никнейму: /{nickname}.
 *
 * Динамический сегмент стоит на верхнем уровне, но статические маршруты
 * (/tournaments, /panel, /spaces и т. д.) имеют приоритет, поэтому
 * служебные адреса сюда не попадают. Несуществующий никнейм отдаёт 404.
 */
const UsernameProfilePage = ({
    params,
}: {
    params: { username: string };
}) => {
    return <ProfilePage identifier={params.username} />;
};

export default UsernameProfilePage;
