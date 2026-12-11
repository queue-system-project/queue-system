// Kolory z palety projektu w Figmie ("Color Palette" i sekcja "Web / Admin").
export const C = {
    purple: "#5657C4", lavender: "#DBDCF3", tint: "#F1F1FB",
    yellow: "#FFF2A8", green: "#DDF9DD", greenBar: "#BBF2BC", red: "#FFE0DE", grey: "#F5F5F5", rating: "#FFF7DE",
    border: "#E5E5E5", white: "#FFFFFF", black: "#000000", dark: "#393939",
    // Ciemniejsze niż w palecie mobilnej, aby tekst na bieli miał kontrast co najmniej 4.5:1.
    muted: "#666666", greenText: "#128A15", danger: "#CD1515", load: "#CE1B1B",
};

export const STATUS = {
    waiting: { label: "statusWaiting", color: C.yellow },
    confirmed: { label: "statusConfirmed", color: C.lavender },
    in_service: { label: "statusInService", color: C.green },
    completed: { label: "statusCompleted", color: C.green },
    missed: { label: "statusMissed", color: C.grey },
    skipped: { label: "statusSkipped", color: C.grey },
    cancelled: { label: "statusCancelled", color: C.red },
};

export const EMPLOYEE_STATUS = {
    active: { label: "statusActive", color: C.green },
    idle: { label: "statusIdle", color: C.lavender },
    offline: { label: "statusOffline", color: C.border },
};
