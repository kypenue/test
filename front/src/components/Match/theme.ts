import { createTheme } from "@g-loot/react-tournament-brackets/dist/esm";

const GlootTheme = createTheme({
    textColor: {
        main: "#FFFFFF",
        highlighted: "#FFFFFF",
        dark: "rgba(185, 190, 236, 0.55)",
    },
    matchBackground: {
        wonColor: "rgba(97, 34, 224, 0.3)",
        lostColor: "transparent",
    },
    score: {
        background: {
            wonColor: "#2A1F63",
            lostColor: "#0E0029",
        },
        text: {
            highlightedWonColor: "#FFFFFF",
            highlightedLostColor: "#FFFFFF",
        },
    },
    border: {
        color: "rgba(97, 34, 224, 0.3)",
        highlightedColor: "#B9BEEC",
    },
    roundHeader: { backgroundColor: "#2A2065", fontColor: "#FFFFFF" },
    connectorColor: "rgba(185, 190, 236, 0.3)",
    connectorColorHighlight: "#B9BEEC",
    svgBackground: "#1C173A",
    canvasBackground: "#1C173A",
});

export default GlootTheme;