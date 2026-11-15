"use client";

import React from "react";
import { ProfilePageLayout } from "@/components/ProfilePage/ProfilePageLayout";

const UserProfileLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => <ProfilePageLayout>{children}</ProfilePageLayout>;

export default UserProfileLayout;
