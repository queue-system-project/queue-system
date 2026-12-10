import { validateIntervals, normalizeIntervals } from "../adminSchedule";
import { aggregateStats, formatDuration } from "../admin/statsUtils";
import { toDateKey, isShiftActive } from "../employee/shift";

test("grafik zachowuje przerwę i odrzuca nakładające się przedziały", () => {
    const rows = normalizeIntervals([{ day_of_week: 0, start_time: "08:00:00", end_time: "12:00:00" },
        { day_of_week: 0, start_time: "13:00:00", end_time: "17:00:00" }]);
    expect(rows).toHaveLength(2);
    expect(() => validateIntervals(rows)).not.toThrow();
    expect(() => validateIntervals([...rows, { day_of_week: 0, start_time: "11:00", end_time: "14:00" }])).toThrow();
    expect(() => validateIntervals([{ day_of_week: 0, start_time: "22:00", end_time: "06:00" }])).toThrow();
});
test("brak grafiku nie zeruje czasu pracy, średnia wizyt jest ważona", () => {
    expect(aggregateStats([])).toBeNull();
    const result = aggregateStats([{ confirmed: 1, avgServiceMinutes: 10, workMinutes: null, idleMinutes: null },
        { confirmed: 3, avgServiceMinutes: 30, workMinutes: 90, idleMinutes: 5 }]);
    expect(result.avgServiceMinutes).toBe(25);
    expect(result.workMinutes).toBeNull();
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(59.9)).toBe("1 h");
});
test("data instytucji i zmiana używają Europe/Warsaw", () => {
    expect(toDateKey(new Date("2026-12-10T23:30:00Z"))).toBe("2026-12-11");
    const employee = { working_hours: [{ day_of_week: 3, start_time: "09:00", end_time: "17:00" }] };
    expect(isShiftActive(employee, new Date("2026-12-10T08:30:00Z"))).toBe(true);
    expect(isShiftActive(employee, new Date("2026-12-10T16:00:00Z"))).toBe(false);
});
