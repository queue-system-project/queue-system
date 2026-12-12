// Telefon bez prefiksu traktujemy jako polski, tak samo jak w aplikacji mobilnej.
export const normalizeLogin = value => {
    const login = value.trim();
    if (login.includes("@")) return login;
    const phone = login.replace(/\s/g, "");
    return phone.startsWith("+") ? phone : `+48${phone}`;
};

export const fullName = person => [person?.first_name, person?.last_name].filter(Boolean).join(" ") || person?.email || "—";
export const initials = person => [person?.first_name, person?.last_name].filter(Boolean).map(part => part[0].toUpperCase()).join("");

export const isValidEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
export const matches = (text, query) => text.toLowerCase().includes(query.trim().toLowerCase());
// Wartość zapisana w API może być spoza listy opcji; nie może zniknąć z pola wyboru.
export const withCurrent = (values, current) => [...new Set([...values, current])].sort((a, b) => a - b);

// API zwraca czas UTC; starsze pola nie mają strefy.
const parse = value => (value ? new Date(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`) : null);
export const formatTime = (value, t) => parse(value)?.toLocaleTimeString(t.locale, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" }) ?? "—";
export const formatDate = (value, t) => parse(value)?.toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" }) ?? "—";
// Dzień instytucji ("YYYY-MM-DD") bez przeliczania strefy.
export const formatDay = (value, t) => (value ? new Date(`${value}T12:00:00Z`).toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" }) : "—");
export const minutes = (value, t) => (value == null ? "—" : `${Math.round(value)} ${t.min}`);
export const delay = (value, t) => (value == null ? "—" : `${Math.max(0, Math.round(value))} ${t.min}`);
