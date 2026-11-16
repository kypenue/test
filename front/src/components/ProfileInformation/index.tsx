import {
    Alert,
    Col,
    Descriptions,
    Divider,
    Empty,
    Flex,
    Row,
    Skeleton,
    Typography,
} from "antd";
import Link from "next/link";
import {
    useGetCurrentUserQuery,
    useGetUserByIdQuery,
} from "@/services/User/user";
import { useIsCurrentUser } from "@/shared/hooks/useIsCurrentUser";
import { ContentCard } from "@/components/ContentCard";
import { useGetProfileGames } from "@/shared/hooks/useGetProfileGames";
import { ProfileGameAccounts } from "@/components/ProfileGameAccountsWrapper/ProfileGameAccounts";
import s from "./style.module.scss";
import { ProfileSectionTitle } from "@/components/ProfileSectionTitle";
import { useGetUserSeriesQuery } from "@/services/Tournament/tournament";
import { RecentMatchCard } from "@/components/RecentMatches/RecentMatchCard";
import { RecentSeriesModel } from "@/shared/types/models/Series";
import { EmptyList } from "@/components/TournamentsList/EmptyList";
import { calculateAge } from "@/shared/lib/calculateAge";
import { normalizeCountryName } from "@/shared/constants/countries";
import { CountryFlag } from "@/components/CountryFlag";
import { useProfileParams } from "@/components/ProfilePage/ProfileContext";
import { UserSocialLinks } from "@/components/UserSocialLinks";

export const ProfileInformation = () => {
    const { userId, profileHref } = useProfileParams();

    const { currentData, isLoading } = useGetUserByIdQuery(userId);

    const { currentData: currentUser } = useGetCurrentUserQuery();

    const isCurrentUser = useIsCurrentUser(userId);

    const { gamesData, isLoading: isGameAccountsLoading } =
        useGetProfileGames();

    const { currentData: userSeries } = useGetUserSeriesQuery(
        {
            userId: !isCurrentUser ? userId : (currentUser?.id ?? ""),
            order_by: "updated_at",
            page: 1,
            per_page: 3,
        },
        { skip: !currentUser?.id },
    );

    return (
        <Row gutter={[16, 16]}>
            <Col sm={24} md={17}>
                <section>
                    <ProfileSectionTitle
                        link={`${profileHref}?account_tab=game_accounts`}
                        title={"Игровые аккаунты"}
                    />
                    {gamesData?.length === 0 && (
                        <Empty
                            imageStyle={{ height: "fit-content" }}
                            image={<Typography.Title>👾</Typography.Title>}
                            description={"Игровые аккаунты еще не добавлены"}
                        />
                    )}
                    <ProfileGameAccounts
                        userId={userId}
                        data={gamesData?.slice(0, 2)}
                        isLoading={isGameAccountsLoading}
                    />
                </section>
                <section className={s.section}>
                    <ProfileSectionTitle
                        link={`${profileHref}?account_tab=series`}
                        title={"Последние серии"}
                    />
                    {userSeries?.payload?.length === 0 && (
                        <Empty
                            imageStyle={{
                                height: "fit-content",
                            }}
                            image={<Typography.Title>🍃</Typography.Title>}
                            description={"Нет сыгранных серий"}
                        />
                    )}
                    <Row gutter={[16, 16]}>
                        {userSeries?.payload?.map((data) => (
                            <Col xs={24} sm={12} lg={8} key={data.id}>
                                <RecentMatchCard
                                    series={
                                        {
                                            ...data,
                                            tournament_name:
                                                data.tournament?.name ?? "",
                                            team1: null,
                                            team2: null,
                                        } as unknown as RecentSeriesModel
                                    }
                                />
                            </Col>
                        ))}
                    </Row>
                </section>
            </Col>
            <Col sm={24} md={7}>
                <ContentCard color="#22195A">
                    {!currentData && isLoading && <Skeleton active />}
                    {currentData && (
                        <Flex vertical={true} gap={12}>
                            {/* Верхняя черта отделяет «Информацию о себе» от
                                шапки профиля — как нижняя отделяет соцсети. */}
                            <Divider className={s.divider} />
                            <Typography.Paragraph
                                className={s.about}
                                type={
                                    currentData.about?.trim()
                                        ? undefined
                                        : "secondary"
                                }
                            >
                                {currentData.about?.trim() ||
                                    "Информация отсутствует."}
                            </Typography.Paragraph>
                            {/* Имя и фамилия уже видны под ником в шапке. */}
                            <Descriptions layout={"vertical"}>
                                <Descriptions.Item
                                    className={s.description}
                                    label="Дата рождения"
                                >
                                    {currentData.birth_date
                                        .split("-")
                                        .reverse()
                                        .join(".")} ({calculateAge(currentData.birth_date)})
                                </Descriptions.Item>
                            </Descriptions>
                            <Descriptions layout={"vertical"}>
                                {currentData.country && currentData.city && (
                                    <Descriptions.Item
                                        className={s.description}
                                        label="Местоположение"
                                    >
                                        <Flex gap={8} align={"center"}>
                                            <CountryFlag
                                                country={currentData.country}
                                                width={20}
                                                height={20}
                                            />
                                            <span>
                                                {normalizeCountryName(
                                                    currentData.country,
                                                )}
                                                , {currentData.city}
                                            </span>
                                        </Flex>
                                    </Descriptions.Item>
                                )}
                            </Descriptions>
                            {!currentData.country &&
                                !currentData.city &&
                                isCurrentUser && (
                                    <Alert
                                        message={"Укажите страну и город"}
                                        description={
                                            <>
                                                Для участия в турнирах
                                                необходимо заполнить страну и
                                                город{" "}
                                                <Link href={"/panel"}>
                                                    в настройках
                                                </Link>
                                            </>
                                        }
                                    />
                                )}
                            {(currentData.tg_login ||
                                (currentData.social_links?.length ?? 0) >
                                    0) && (
                                <>
                                    <Divider className={s.divider} />
                                    <UserSocialLinks
                                        tgLogin={currentData.tg_login}
                                        links={currentData.social_links}
                                    />
                                </>
                            )}
                            {!currentData.tg_login && isCurrentUser && (
                                <Alert
                                    message={"Укажите Telegram"}
                                    description={
                                        <>
                                            Для участия в турнирах необходимо
                                            указать Telegram для связи{" "}
                                            <Link href={"/panel"}>
                                                в настройках
                                            </Link>
                                        </>
                                    }
                                />
                            )}
                        </Flex>
                    )}
                </ContentCard>
            </Col>
        </Row>
    );
};
