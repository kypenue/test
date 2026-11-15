import { Col, Row } from "antd";
import { useProfileParams } from "@/components/ProfilePage/ProfileContext";
import { useGetProfileGames } from "@/shared/hooks/useGetProfileGames";
import { ContentCard } from "@/components/ContentCard";
import { ProfileGameAccounts } from "@/components/ProfileGameAccountsWrapper/ProfileGameAccounts";

export const ProfileGamesWrapper = () => {
    const { userId } = useProfileParams();

    const { gamesData, isLoading } = useGetProfileGames();

    return (
        <ContentCard>
            <Row align={"middle"} gutter={[24, 24]}>
                <Col span={24}>
                    <ProfileGameAccounts
                        userId={userId}
                        isLoading={isLoading}
                        data={gamesData}
                    />
                </Col>
            </Row>
        </ContentCard>
    );
};
