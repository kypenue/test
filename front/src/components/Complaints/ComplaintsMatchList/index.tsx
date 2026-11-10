"use client";
import { Skeleton } from "antd";

import { useGetComplaintsByMatchQuery } from "@/services/Complaints/complaints";
import { ComplaintsList } from "../ComplaintsList";

import s from "../style.module.scss";

export interface ComplaintsMatchListProps {
    isAdmin: boolean;
    params: { tournamentId: string; seriesId: string; matchId: string };
}

const ComplaintsMatchList = ({ params, isAdmin }: ComplaintsMatchListProps) => {
    const { currentData: complaints, isLoading } = useGetComplaintsByMatchQuery(
        { ...params },
    );

    if (isLoading) {
        return <Skeleton active />;
    }

    // Пустая серая плашка «жалобы» без содержимого только путает.
    // Показываем карточку, если есть хотя бы одна незакрытая жалоба.
    const hasComplaints = !!complaints?.some(
        (complaint) => complaint.status !== 4,
    );

    if (!hasComplaints) {
        return null;
    }

    return (
        <div className={s.card}>
            <p className={s.title}>жалобы</p>
            <ComplaintsList complaints={complaints} isAdmin={isAdmin} />
        </div>
    );
};

export { ComplaintsMatchList };
