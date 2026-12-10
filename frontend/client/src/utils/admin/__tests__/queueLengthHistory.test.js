import { toHourlyPoints } from "../queueLengthHistory";

// Godziny w teście liczone tak samo jak w kodzie (strefa urządzenia).
const at = hourUtc => `2026-12-10T${String(hourUtc).padStart(2, "0")}:15:00`;
const local = hourUtc => new Date(`${at(hourUtc)}Z`).getHours();

describe("toHourlyPoints", () => {
    it("returns empty list for no data", () => {
        expect(toHourlyPoints([])).toEqual([]);
        expect(toHourlyPoints(undefined)).toEqual([]);
    });

    it("takes the hourly max and carries the last length into empty hours", () => {
        const points = [
            { recorded_at: at(8), queue_length: 1 },
            { recorded_at: "2026-12-10T08:40:00", queue_length: 3 },
            { recorded_at: "2026-12-10T08:50:00", queue_length: 2 },
            { recorded_at: at(10), queue_length: 0 },
        ];

        expect(toHourlyPoints(points)).toEqual([
            { label: String(local(8)), value: 3 },
            { label: String(local(9)), value: 2 },
            { label: String(local(10)), value: 0 },
        ]);
    });

    it("accepts timestamps that already have a timezone", () => {
        const [point] = toHourlyPoints([{ recorded_at: `${at(12)}Z`, queue_length: 4 }]);
        expect(point).toEqual({ label: String(local(12)), value: 4 });
    });
});
