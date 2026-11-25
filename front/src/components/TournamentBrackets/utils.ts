import { OptionsType } from "@g-loot/react-tournament-brackets/dist/esm";

const roundTextGenerator = (columnIndex: number, numOfRounds: number) => {
    if (columnIndex === numOfRounds) {
        return "Финал";
    }
    if (columnIndex === numOfRounds - 1) {
        return "Полуфинал";
    }
    if (columnIndex < numOfRounds - 1) {
        return `Раунд ${columnIndex}`;
    }
};
export const DOUBLE_ELIMINATION_OPTIONS: { style: OptionsType } = {
    style: {
        boxHeight: 150,
        spaceBetweenColumns: 35,
        spaceBetweenRows: 20,
        canvasPadding: 4,
        width: 170,
        connectorColor: "rgba(185, 190, 236, 0.3)",
        connectorColorHighlight: "#B9BEEC",
        roundHeader: {
            backgroundColor: "#2A2065",
            fontColor: "#FFFFFF",
            fontSize: 16,
            height: 40,
            marginBottom: 25,
            fontFamily: '"Roboto", "Arial", "Helvetica", sans-serif',
            roundTextGenerator: roundTextGenerator,
        },
    },
};
