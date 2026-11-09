import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import s from "./style.module.scss";

// Скорость прокрутки текста при наведении, px/сек
const SCROLL_SPEED = 60;
// Минимальная длительность анимации, сек
const MIN_DURATION = 0.5;
// Небольшой запас, чтобы последняя буква не прилипала к краю плашки
const END_GAP = 2;

export interface MarqueeTextProps {
    children: ReactNode;
    className?: string;
}

/**
 * Однострочный текст. Если он не помещается в контейнер — показывается с «…»,
 * а при наведении на плашку (.tag) плавно сдвигается справа налево,
 * чтобы можно было прочитать строку целиком. При уходе курсора возвращается назад.
 * Сама анимация описана в style.module.scss (.tag:hover .marquee).
 */
export const MarqueeText = ({ children, className }: MarqueeTextProps) => {
    const outerRef = useRef<HTMLSpanElement>(null);
    const innerRef = useRef<HTMLSpanElement>(null);
    const [shift, setShift] = useState(0);

    const measure = useCallback(() => {
        const outer = outerRef.current;
        const inner = innerRef.current;
        if (!outer || !inner) return;
        // Ширина самого текста минус видимая ширина контейнера
        const overflow = inner.getBoundingClientRect().width - outer.clientWidth;
        setShift(overflow > 0 ? Math.ceil(overflow) + END_GAP : 0);
        // На случай старого браузера без overflow: clip — не даём клику
        // оставить контейнер прокрученным.
        outer.scrollLeft = 0;
    }, []);

    useEffect(() => {
        measure();
        const outer = outerRef.current;
        const inner = innerRef.current;
        if (!outer || !inner || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(measure);
        observer.observe(outer);
        // Ширина текста тоже может измениться (например, после загрузки шрифта)
        observer.observe(inner);
        return () => observer.disconnect();
    }, [measure, children]);

    const style = {
        "--marquee-shift": `${shift}px`,
        "--marquee-duration": `${Math.max(MIN_DURATION, shift / SCROLL_SPEED)}s`,
    } as CSSProperties;

    return (
        <span
            ref={outerRef}
            className={[s.value, s.marquee, className].filter(Boolean).join(" ")}
            style={style}
        >
            <span ref={innerRef}>{children}</span>
        </span>
    );
};
