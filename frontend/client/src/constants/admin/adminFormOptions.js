// Wspólne opcje formularzy edycji w panelu admina.

export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

// Godziny co 30 min od 06:00 do 22:00.
export const TIMES = Array.from({ length: 33 }, (_, index) => {
    const minutes = 6 * 60 + index * 30;
    const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
    const mm = String(minutes % 60).padStart(2, "0");
    return `${hh}:${mm}`;
});

// value = wartość zapisywana w instytucji, key = klucz tłumaczenia.
export const INSTITUTION_CATEGORIES = [
    { value: "Healthcare", key: "categoryHealthcare" },
    { value: "Banking & Finance", key: "categoryBankingFinance" },
    { value: "Government Services", key: "categoryGovernmentServices" },
    { value: "Beauty & Wellness", key: "categoryBeautyWellness" },
    { value: "Education", key: "categoryEducation" },
    { value: "Transport", key: "categoryTransport" },
    { value: "Insurance", key: "categoryInsurance" },
    { value: "Legal Services", key: "categoryLegalServices" },
];

export const getCategoryLabel = (category, t) => {
    const match = INSTITUTION_CATEGORIES.find(item => item.value === category);
    return match ? t[match.key] : category;
};

export const MAX_QUEUE_OPTIONS = Array.from({ length: 100 }, (_, index) => index + 1);

// Czas trwania usługi co 5 min do 3 godzin.
export const DURATION_OPTIONS = Array.from({ length: 36 }, (_, index) => (index + 1) * 5);

export const isValidEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// Opcje formularza są oddzielone od przykładowych ustawień; wartości odczytuje API.
export const OFFSET_OPTIONS = [5, 10, 15];
export const TRIGGER_OPTIONS = [5, 10, 15, 20, 25, 30, 45, 60];
export const RESPONSE_OPTIONS = [1, 2, 3, 4, 5, 10, 15, 30, 60];
