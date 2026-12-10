const DAYS = [
    "Monday", "Tuesday", "Wednesday", "Thursday",
    "Friday", "Saturday", "Sunday",
];

export function buildWorkingHours(workingHours) {
    // Kilka przedziałów jednego dnia musi pozostać widoczne, również w podglądzie profilu.

    return DAYS.map((day, index) => {
        const intervals = workingHours.filter(item => item.day_of_week === index)
            .sort((a,b) => a.start_time.localeCompare(b.start_time));

        if (!intervals.length) {
            return { day, closed: true };
        }

        return {
            day,
            from: intervals.map(row => row.start_time.slice(0, 5)).join("\n"),
            to: intervals.map(row => row.end_time.slice(0, 5)).join("\n"),
            closed: false,
        };
    });
}
