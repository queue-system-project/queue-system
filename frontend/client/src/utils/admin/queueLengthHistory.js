// Historia długości kolejki z API -> punkty godzinowe dla AppointmentsLineChart.
// recorded_at przychodzi w UTC bez strefy, więc dopisujemy "Z" i liczymy godziny lokalnie.
// Wartość godziny = największa długość w tej godzinie; godzina bez zmian
// przejmuje długość, z którą skończyła się poprzednia.

const parseUtc = value => new Date(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`);

export const toHourlyPoints = points => {
    if (!points?.length) return [];

    const hours = new Map();

    [...points]
        .sort((a, b) => parseUtc(a.recorded_at) - parseUtc(b.recorded_at))
        .forEach(point => {
            const hour = parseUtc(point.recorded_at).getHours();
            const current = hours.get(hour);

            hours.set(hour, {
                max: Math.max(current?.max ?? 0, point.queue_length),
                last: point.queue_length,
            });
        });

    const keys = [...hours.keys()];
    const first = Math.min(...keys);
    const lastHour = Math.max(...keys);
    const result = [];
    let carried = 0;

    for (let hour = first; hour <= lastHour; hour += 1) {
        const bucket = hours.get(hour);

        result.push({ label: String(hour), value: bucket ? bucket.max : carried });
        if (bucket) carried = bucket.last;
    }

    return result;
};
