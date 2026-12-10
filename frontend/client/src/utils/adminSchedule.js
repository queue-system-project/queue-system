// Walidacja lokalna odpowiada formatowi godzin ściennych Europe/Warsaw w API.
export const normalizeIntervals = rows => rows.map(row => ({ day_of_week: row.day_of_week,
    start_time: row.start_time.slice(0, 5), end_time: row.end_time.slice(0, 5) }));
// t: słownik tłumaczeń ekranu; bez niego komunikaty są po polsku.
export function validateIntervals(rows, t = {}) {
    for (const row of rows) {
        if (![row.start_time, row.end_time].every(value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)) || row.start_time >= row.end_time) {
            throw new Error(t.scheduleInvalidHours ?? "Podaj godziny HH:MM; koniec musi być późniejszy niż początek.");
        }
    }
    const sorted = [...rows].sort((a,b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time));
    if (sorted.some((row, index) => index && sorted[index - 1].day_of_week === row.day_of_week && sorted[index - 1].end_time > row.start_time)) {
        throw new Error(t.scheduleOverlap ?? "Przedziały pracy nie mogą się nakładać.");
    }
}
