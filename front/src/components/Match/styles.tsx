import styled, { css } from "styled-components";

export const Wrapper = styled.div`
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: stretch;
    height: 100%;
    font-family: ${({ theme }) => theme.fontFamily};
`;
export const TopText = styled.p`
    color: rgba(185, 190, 236, 0.55) !important;
    font-size: 10px !important;
    letter-spacing: 0.3px;
`;
export const BottomText = styled.p`
    color: rgba(185, 190, 236, 0.55) !important;
    font-size: 10px !important;
    flex: 0 0 0;
    text-align: center;
    margin-top: 0.2rem;
    min-height: 1.25rem;
`;
export const StyledMatch = styled.div`
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    justify-content: space-between;
    box-sizing: border-box;
    background: #22195a;
    border: 1px solid rgba(97, 34, 224, 0.3);
    border-radius: 8px;
    overflow: hidden;
`;

export const Team = styled.div`
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
`;

interface ScoreProps {
    won?: boolean;
}

export const Score = styled.div<ScoreProps>`
    display: flex;
    height: 100%;
    padding: 0 0.2rem;
    align-items: center;
    box-sizing: border-box;
    /* Фиксированная колонка счёта: длинный ник не должен её выдавливать. */
    flex: 0 0 26px;
    width: 26px;
    min-width: 26px;
    justify-content: center;
    border-left: 1px solid rgba(185, 190, 236, 0.14);
    background: ${({ theme, won }: any) =>
        won
            ? theme.score.background.wonColor
            : theme.score.background.lostColor};
    color: ${({ theme, won }: any) =>
        won ? theme.textColor.highlighted : "#ffffff"};
    font-family: var(--score-board), "Roboto", "Arial", sans-serif;
    font-size: 16px;
    font-weight: 600;
    line-height: 1;
`;

interface SideProps {
    won?: boolean;
    hovered?: boolean;
}

export const Side = styled.div<SideProps>`
    display: flex;
    height: 100%;
    align-items: center;
    justify-content: space-between;
    padding: 0 0 0 0.5rem;
    background: ${({ theme, won }: any) =>
        won ? theme.matchBackground.wonColor : theme.matchBackground.lostColor};

    :first-of-type {
        // border-top-right-radius: 3px;
        // border-top-left-radius: 3px;
        // border-top-width: 2px;
    }

    :last-of-type {
        // border-bottom-right-radius: 3px;
        // border-bottom-left-radius: 3px;
        // border-bottom-width: 2px;
    }

    // border-right: 4px solid ${({ theme }) => theme.border.color};
    // border-left: 4px solid ${({ theme }) => theme.border.color};
    // border-top: 1px solid ${({ theme }) => theme.border.color};
    // border-bottom: 1px solid ${({ theme }) => theme.border.color};

    transition: background 0.2s
        ${({ theme }) => theme.transitionTimingFunction};

    ${Team} {
        color: #ffffff;
    }

    ${Score} {
        color: #ffffff;
    }

    ${({ hovered, won }: any) =>
        hovered &&
        css`
            background: ${won
                ? "rgba(97, 34, 224, 0.34)"
                : "rgba(97, 34, 224, 0.2)"};

            ${Team} {
                color: #ffffff;
            }

            ${Score} {
                color: #ffffff;
            }
        `}
`;

interface LineProps {
    highlighted?: boolean;
}

export const Line = styled.div<LineProps>`
    height: 1px;
    transition: border-color 0.5s ${({ theme }) => theme.smooth};

    border-width: 1px;
    border-style: solid;
    border-color: ${({ highlighted }: any) =>
        highlighted ? "#B9BEEC" : "rgba(185, 190, 236, 0.15)"};
`;

export const Anchor = styled.a`
    text-decoration: none;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    justify-content: space-between;

    &:hover {
        text-decoration: none;
    }
`;