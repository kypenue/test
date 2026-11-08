import { countriesList } from "@/shared/constants/countries";

export const CountryFlag = ({
    country,
    width,
    height,
    borderRadius,
    style,
}: {
    country: string;
    width?: number;
    height?: number;
    borderRadius?: number;
    style?: React.CSSProperties;
}) => {
    const normalized = country?.trim().toLowerCase();
    const flag = countriesList.find(
        (item) => item?.value?.toLowerCase() === normalized,
    )?.flag;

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