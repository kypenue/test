import Link from "next/link";
import { NewCard } from "@/components/NewCard";
import type { GetCommunitiesResponse } from "@/services/Communities/community.model";
import Image from "next/image";
import s from "./style.module.scss";

type SpaceListItem = GetCommunitiesResponse["payload"][number];

function initials(text: string): string {
    const parts = text.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return text.slice(0, 2).toUpperCase();
}

const GRADIENTS = [
    "linear-gradient(135deg, #0e3a54 0%, #0b6b63 100%)",
    "linear-gradient(135deg, #2a2454 0%, #5a3b76 100%)",
    "linear-gradient(135deg, #133a7a 0%, #1b6aa2 100%)",
    "linear-gradient(135deg, #4a3c2a 0%, #9a6b34 100%)",
    "linear-gradient(135deg, #143f4a 0%, #1d6d7a 100%)",
    "linear-gradient(135deg, #2e2c4f 0%, #3f5fa8 100%)",
] as const;

function gradientForKey(key: string) {
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) {
        hash = (hash * 31 + key.charCodeAt(i)) | 0;
    }
    const idx = Math.abs(hash) % GRADIENTS.length;
    return GRADIENTS[idx];
}

export interface SpaceMiniCardProps {
    space: SpaceListItem;
}

export const SpaceMiniCard = ({ space }: SpaceMiniCardProps) => {
    // Фото создателя приходит в его схеме, отдельного запроса больше нет.
    const creatorPhoto = space.creator?.photo_url ?? undefined;

    const creatorUsername = space.creator?.username ?? space.creator?.name ?? "";
    // Старые ники содержали пробелы; миграция заменила их подчёркиваниями.
    // В интерфейсе возвращаем пробелы (ссылка у пространства числовая).
    const creatorDisplayName = creatorUsername.replace(/_/g, " ");

    // Не дублируем название пространства в описании, если оно совпадает
    // с именем создателя или заголовком пространства.
    const normalizedDescription = (space.description ?? "").trim().toLowerCase();
    const showDescription =
        normalizedDescription.length > 0 &&
        normalizedDescription !== creatorUsername.trim().toLowerCase() &&
        normalizedDescription !== (space.title ?? "").trim().toLowerCase();

    const href = `/space/${space.number ?? space.slug ?? space.id}`;
    const cardLabel = space.title || creatorUsername || "Пространство";

    return (
        <div className={s.slideWrapper} key={space.id}>
            <NewCard
                style={{ width: "100%" }}
                cover={
                    <div
                        className={s.cover}
                        style={{
                            backgroundImage: gradientForKey(space.slug ?? space.id),
                        }}
                    >
                        <div className={s.avatar} aria-hidden>
                            {creatorPhoto ? (
                                <Image
                                    src={creatorPhoto}
                                    alt=""
                                    width={124}
                                    height={124}
                                    className={s.avatarImg}
                                    // Фото из S3 через API: грузим напрямую,
                                    // без серверной оптимизации Next.
                                    unoptimized
                                />
                            ) : (
                                <span className={s.avatarText}>
                                    {initials(creatorUsername || space.title)}
                                </span>
                            )}
                        </div>
                    </div>
                }
            >
                {/* Ссылка-оверлей: кликабельна вся площадь карточки,
                    включая обложку и аватар. */}
                <Link
                    href={href}
                    className={s.cardLink}
                    aria-label={cardLabel}
                />

                <h3 className={s.nickname} title={creatorDisplayName}>
                    {creatorDisplayName}
                </h3>
                <p className={s.role}>Стример</p>
                <p className={s.desc} title={showDescription ? space.description : undefined}>
                    {showDescription ? space.description : ""}
                </p>
            </NewCard>
        </div>
    );
};
