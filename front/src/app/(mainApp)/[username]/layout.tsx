"use client";

import React from "react";
import { ProfilePageLayout } from "@/components/ProfilePage/ProfilePageLayout";

const UsernameProfileLayout = ({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) => <ProfilePageLayout>{children}</ProfilePageLayout>;

export default UsernameProfileLayout;
