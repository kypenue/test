import { Button, Col, Row } from "antd";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import s from "./style.module.scss";
import { clsx } from "clsx";
import localFont from "next/font/local";

const myFont = localFont({
    src: "../../../public/fonts/scoreboard.ttf",
    variable: "--score-board",
});

type ScoreInputProps = {
    value: number | undefined;
    onChange: (value: number | undefined) => void;
    className?: string;
    label: string;
};

/**
 * Поле счёта: видимая цифра рисуется обычным текстом (scoreboard-шрифт),
 * а сверху лежит прозрачный input. Нативные input-ы на мобильных браузерах
 * обрезают высокий scoreboard-шрифт, здесь этой проблемы нет.
 */
const ScoreInput = ({ value, onChange, className, label }: ScoreInputProps) => (
    <div className={clsx(s.inputBox, className)}>
        <span className={s.inputValue}>{value ?? "—"}</span>
        <input
            className={s.inputControl}
            type={"text"}
            inputMode={"numeric"}
            pattern={"[0-9]*"}
            maxLength={2}
            value={value ?? ""}
            onChange={(event) => {
                // Не используем type="number": у него браузерные стрелки,
                // из-за которых клик по верхней/нижней половине поля
                // прибавлял/убавлял счёт.
                const digits = event.target.value.replace(/\D/g, "");
                onChange(digits === "" ? undefined : Math.min(+digits, 99));
            }}
            aria-label={label}
        />
    </div>
);

export interface CompetitionScoreProps {
    isDisabled?: boolean;
    href?: string;
    defaultHomeScore?: number | undefined;
    defaultGuestScore?: number | undefined;
    onChange?: (
        homeScore: number | undefined,
        guestScore: number | undefined,
    ) => void;
    isAllowedToWriteScore: boolean;
    status?: number;
    /** Компактный счёт для узких экранов: остаётся между никами. */
    compact?: boolean;
    /**
     * Оставить пустое место под «Заполнить», даже если ссылки нет.
     * Нужно большим карточкам, где блоки игроков смещены вниз: без запаса
     * по высоте они вылезают за нижнюю границу карточки.
     */
    reserveActionsSpace?: boolean;
}

export const CompetitionScore = ({
    isDisabled,
    href,
    defaultHomeScore = undefined,
    defaultGuestScore = undefined,
    onChange,
    isAllowedToWriteScore,
    status,
    compact = false,
    reserveActionsSpace = false,
}: CompetitionScoreProps) => {
    const router = useRouter();
    const [homeScore, setHomeScore] = useState<number>();
    const [guestScore, setGuestScore] = useState<number>();
    useEffect(() => {
        if (defaultHomeScore !== undefined && defaultGuestScore !== undefined) {
            setHomeScore(defaultHomeScore);
            setGuestScore(defaultGuestScore);
        }
    }, [defaultHomeScore, defaultGuestScore]);

    useEffect(() => {
        if (onChange) {
            onChange(homeScore, guestScore);
        }
    }, [homeScore, guestScore, onChange]);

    const isAdvantageMatch = status === 10;

    const isFillLinkAvailable =
        href && isAllowedToWriteScore && !isAdvantageMatch;

    return (
        <Row
            className={clsx(s.competitionScore, myFont.variable, {
                [s.compact]: compact,
            })}
            gutter={[8, 8]}
        >
            <Col>
                <Row
                    gutter={8}
                    className={s.scoreWrapper}
                    justify={"center"}
                    align={"middle"}
                >
                    <Col className={clsx(s.inputWrapper, s.firstScore)}>
                        {!isDisabled ? (
                            <ScoreInput
                                value={homeScore}
                                onChange={setHomeScore}
                                label={"Счёт первого игрока"}
                            />
                        ) : (
                            <p className={s.scoreText}>
                                {defaultHomeScore ?? "—"}
                            </p>
                        )}
                    </Col>
                    <Col>
                        <p
                            className={s.scoreText}
                            style={{ textAlign: "center" }}
                        >
                            :
                        </p>
                    </Col>
                    <Col className={s.inputWrapper}>
                        {!isDisabled ? (
                            <ScoreInput
                                value={guestScore}
                                onChange={setGuestScore}
                                label={"Счёт второго игрока"}
                            />
                        ) : (
                            <p className={s.scoreText}>
                                {defaultGuestScore ?? "—"}
                            </p>
                        )}
                    </Col>
                </Row>
            </Col>
            {/*
             * «Заполнить» рендерим только когда ссылка действительно есть:
             * иначе пустой резерв растягивал карточку и оставлял полосу под
             * никами. Исключение — большие карточки со смещёнными вниз
             * игроками (reserveActionsSpace): им запас по высоте нужен.
             */}
            {isFillLinkAvailable ? (
                <Col span={24} className={s.actions}>
                    <Button
                        type={"link"}
                        onClick={() => router.push(href)}
                    >
                        Заполнить
                    </Button>
                </Col>
            ) : (
                reserveActionsSpace && (
                    <Col span={24} className={s.actions} aria-hidden>
                        <span className={s.actionsPlaceholder} />
                    </Col>
                )
            )}
        </Row>
    );
};