const pad = value => String(value).padStart(2, "0");

// "YYYY-MM-DD" w czasie lokalnym (backend liczy dzień biznesowy w strefie instytucji).
export const toDateKey = (date = new Date()) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Dzień tygodnia jak w backendzie: 0 = poniedziałek.
export const weekdayIndex = (date = new Date()) => (date.getDay() + 6) % 7;

// "07:00:00" -> "07:00"
export const shortTime = value => (value ? String(value).slice(0, 5) : "");

// Czy pracownik jest teraz w trakcie zmiany: dzień roboczy, bez dnia wolnego, w godzinach pracy.
// holidays: daty "YYYY-MM-DD" (instytucja) albo indeksy dni tygodnia (stare dane panelu admina).
export function isShiftActive(employee, now = new Date()) {
    if (!employee) return false;

    const weekday = weekdayIndex(now);
    const holidays = employee.holidays ?? [];
    if (holidays.includes(weekday) || holidays.includes(toDateKey(now))) return false;

    const hours = (employee.working_hours ?? []).filter(item => item.day_of_week === weekday);
    const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

    return hours.some(item => time >= shortTime(item.start_time) && time < shortTime(item.end_time));
}
