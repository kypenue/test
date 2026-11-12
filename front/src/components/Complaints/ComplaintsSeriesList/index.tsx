"use client";
import { Skeleton } from "antd";

import { useGetComplaintsBySeriesQuery } from "@/services/Complaints/complaints";
import { useToken } from "@/shared/hooks/useToken";
import { ComplaintsList } from "../ComplaintsList";

import s from "../style.module.scss";

export interface ComplaintsSeriesListProps {
    isAdmin: boolean;
    params: { tournamentId: string; seriesId: string };
}

const ComplaintsSeriesList = ({
    params,
    isAdmin,
}: ComplaintsSeriesListProps) => {
    const { token } = useToken();
    // Жалобы видны только участникам серии и модераторам, поэтому
    // анонимному гостю этот запрос не нужен (иначе лишний 401).
    const { currentData: complaints, isLoading } =
        useGetComplaintsBySeriesQuery(
            { ...params },
            { skip: !token },
        );

    if (isLoading) {
        return <Skeleton active />;
    }

    // Не показываем пустую карточку «жалобы» без самих жалоб.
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

export { ComplaintsSeriesList };
