const RATING_LOCALE = "ru-RU";

/** Процент с одним знаком после запятой (OWA в рейтинге швейцарской системы). */
export const formatPercentage = (value: number, locale = RATING_LOCALE) => {
    return Intl.NumberFormat(locale, {
        style: "percent",
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    }).format(value);
};

/**
 * OWA в таблице рейтинга: доля уже приходит как 0..1, показываем проценты
 * с округлением до десятых. Например 0.57143 -> "57,1".
 */
export const formatOwa = (value?: number | null, locale = RATING_LOCALE) => {
    if (value === null || value === undefined || Number.isNaN(value)) {
        return "";
    }

    return Intl.NumberFormat(locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    }).format(value * 100);
};

/**
 * OGDA в таблице рейтинга: округляем до сотых, но целые числа показываем
 * с одним знаком после запятой (1.000 -> "1,0", 1.333 -> "1,33").
 */
export const formatOgda = (value?: number | null, locale = RATING_LOCALE) => {
    if (value === null || value === undefined || Number.isNaN(value)) {
        return "";
    }

    const fractionDigits = Number.isInteger(value) ? 1 : 2;

    return Intl.NumberFormat(locale, {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
    }).format(value);
};
