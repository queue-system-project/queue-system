// Dzień instytucji nie zależy od strefy telefonu.
export const toDateKey = (date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
export const weekdayIndex = (date = new Date()) => (new Date(`${toDateKey(date)}T12:00:00Z`).getUTCDay() + 6) % 7;

// "07:00:00" -> "07:00"
export const shortTime = value => (value ? String(value).slice(0, 5) : "");

// Czy pracownik jest teraz w trakcie zmiany: dzień roboczy, bez dnia wolnego, w godzinach pracy.
// holidays: daty "YYYY-MM-DD" (instytucja) albo indeksy dni tygodnia (stare dane panelu admina).
export function isShiftActive(employee, now = new Date()) {
    if (!employee) return false;
    if (typeof employee.shift_active === "boolean") return employee.shift_active;

    const weekday = weekdayIndex(now);
    const holidays = employee.holidays ?? [];
    if (holidays.includes(weekday) || holidays.includes(toDateKey(now))) return false;

    const hours = (employee.working_hours ?? []).filter(item => item.day_of_week === weekday);
    const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);

    return hours.some(item => time >= shortTime(item.start_time) && time < shortTime(item.end_time));
}
