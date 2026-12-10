import { validateIntervals } from "./adminSchedule";

const short = value => value.slice(0, 5);
const fields = rows => rows.map(({ day_of_week, start_time, end_time }) => ({ day_of_week, start_time, end_time }));
const canonical = rows => JSON.stringify(fields(rows).sort((a,b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)));

// Dawny formularz pokazuje jeden przedział. Niewidoczne przerwy zostają w zapisie;
// zmiana wieloprzedziałowego dnia wymaga pełnego edytora i jest jawnie odrzucana.
export function saveLegacyDays(initial, current, days, closedValues = ["closed"]) {
    if (canonical(initial) !== canonical(current)) throw new Error("Grafik zmienił się na serwerze. Otwórz formularz ponownie.");
    const output = [];
    for (let day = 0; day < 7; day++) {
        const original = initial.filter(row => row.day_of_week === day);
        const visible = original[original.length - 1];
        const chosen = days[day];
        const unchanged = visible
            ? chosen.from === short(visible.start_time) && chosen.to === short(visible.end_time)
            : closedValues.includes(chosen.from) && chosen.from !== "holiday";
        if (unchanged) { output.push(...fields(original)); continue; }
        if (chosen.from === "holiday") throw new Error("Urlop nie jest cotygodniowym dniem wolnym. Wybierz dzień wolny; daty zamknięcia instytucji dodaje się osobno.");
        if (original.length > 1) throw new Error("Ten dzień zawiera kilka przedziałów. Dotychczasowy formularz nie może ich zmienić; zapisane przerwy pozostają zachowane.");
        if (!closedValues.includes(chosen.from)) output.push({ day_of_week: day, start_time: chosen.from, end_time: chosen.to });
    }
    validateIntervals(output.map(row => ({ ...row, start_time: short(row.start_time), end_time: short(row.end_time) })));
    return output;
}

// Sześć ostatnich godzin mieści się w istniejącym wykresie bez nowego przewijania.
export function recentHours(rows, now = new Date()) {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", hourCycle: "h23" }).format(now));
    return rows.slice(Math.max(0, hour - 5), hour + 1);
}
