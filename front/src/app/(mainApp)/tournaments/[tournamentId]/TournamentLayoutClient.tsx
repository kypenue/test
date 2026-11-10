"use client";

import { Layout } from "antd";
import React from "react";

type TournamentLayoutClientProps = Readonly<{
    children: React.ReactNode;
}>;

export const TournamentLayoutClient = ({
    children,
}: TournamentLayoutClientProps) => {
    return <Layout>{children}</Layout>;
};
