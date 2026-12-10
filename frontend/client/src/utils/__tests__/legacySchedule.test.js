import { saveLegacyDays, recentHours } from "../legacySchedule";

const intervals = [
    { day_of_week: 0, start_time: "08:00:00", end_time: "12:00:00" },
    { day_of_week: 0, start_time: "13:00:00", end_time: "17:00:00" },
];
const days = () => Array.from({ length: 7 }, (_, index) => index === 0
    ? { from: "13:00", to: "17:00" } : { from: "closed", to: "closed" });

test("stary formularz zachowuje niewidoczny poranny przedział i przerwę", () => {
    expect(saveLegacyDays(intervals, intervals, days())).toEqual(intervals);
});
test("zmiana dnia z kilkoma przedziałami jest odrzucana bez utraty danych", () => {
    const changed = days(); changed[0] = { from: "09:00", to: "18:00" };
    expect(() => saveLegacyDays(intervals, intervals, changed)).toThrow("kilka przedziałów");
});
test("prosty dzień można dodać bez zmiany pozostałych przedziałów", () => {
    const changed = days(); changed[1] = { from: "09:00", to: "16:00" };
    expect(saveLegacyDays(intervals, intervals, changed)).toEqual([...intervals, { day_of_week: 1, start_time: "09:00", end_time: "16:00" }]);
});
test("zmiana grafiku przez inną osobę blokuje zapis nieaktualnego formularza", () => {
    expect(() => saveLegacyDays(intervals, [], days())).toThrow("zmienił się");
});
test("urlop nie jest zapisywany jako cotygodniowy dzień wolny", () => {
    const changed = days(); changed[1] = { from: "holiday", to: "holiday" };
    expect(() => saveLegacyDays(intervals, intervals, changed, ["closed", "holiday"])).toThrow("Urlop");
});
test("wykres mieści sześć ostatnich godzin instytucji bez zmiany układu", () => {
    const rows = Array.from({ length: 24 }, (_, hour) => ({ hour, value: hour }));
    expect(recentHours(rows, new Date("2026-12-10T15:00:00Z")).map(row => row.hour)).toEqual([11, 12, 13, 14, 15, 16]);
});
