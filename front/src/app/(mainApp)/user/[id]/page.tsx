"use client";

import { ProfilePage } from "@/components/ProfilePage";

/** Публичный профиль по статическому id: /user/{id}. */
const UserProfilePage = ({ params }: { params: { id: string } }) => {
    return <ProfilePage identifier={params.id} />;
};

export default UserProfilePage;
