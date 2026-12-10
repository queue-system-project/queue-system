// Formatowanie i agregacja statystyk pracownika (czasy w minutach).

export const formatDuration = minutes => {
    if (minutes == null) return "—";
    minutes = Math.round(minutes);
    const hours = Math.floor(minutes / 60);
    const rest = Math.round(minutes % 60);

    if (hours === 0) return `${rest} m`;
    if (rest === 0) return `${hours} h`;
    return `${hours} h ${rest} m`;
};

export const startOfWeek = date => {
    const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
    return result;
};

export const addDays = (date, days) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
};

export const daysBetween = (start, endExclusive) => {
    const days = [];
    for (let day = new Date(start); day < endExclusive; day = addDays(day, 1)) {
        days.push(day);
    }
    return days;
};

// Liczba zakończonych wizyt i średnia ważona; brak grafiku pozostaje brakiem danych.
export const aggregateStats = days => {
    const available = days.filter(Boolean);
    if (!available.length) return null;
    const confirmed = available.reduce((sum, day) => sum + day.confirmed, 0);
    const measured = available.filter(day => day.avgServiceMinutes != null);
    const measuredCount = measured.reduce((sum, day) => sum + day.confirmed, 0);
    const workKnown = available.every(day => day.workMinutes != null);
    const idleKnown = available.every(day => day.idleMinutes != null);
    const worked = available.filter(day => day.working);
    return { confirmed,
        avgServiceMinutes: measuredCount ? Math.round(measured.reduce((sum, day) => sum + day.avgServiceMinutes * day.confirmed, 0) / measuredCount) : null,
        workMinutes: workKnown ? available.reduce((sum, day) => sum + day.workMinutes, 0) : null,
        avgIdleMinutes: idleKnown && worked.length ? Math.round(worked.reduce((sum, day) => sum + day.idleMinutes, 0) / worked.length) : null,
    };
};
