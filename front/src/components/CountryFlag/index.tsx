import { findCountry } from "@/shared/constants/countries";

export const CountryFlag = ({
    country,
    width,
    height,
    borderRadius = "50%",
    style,
}: {
    country: string;
    width?: number;
    height?: number;
    borderRadius?: number | string;
    style?: React.CSSProperties;
}) => {
    const flag = findCountry(country)?.flag;

    // Флаги нет в списке: не показываем флаг, только инициалы/название
    if (!flag) return null;

    return (
        <img
            style={{ width, height, borderRadius, ...style }}
            alt={country}
            src={flag}
        />
    );
};