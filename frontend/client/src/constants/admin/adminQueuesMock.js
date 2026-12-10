// Przykładowe aktywne kolejki instytucji (usługa + obsługujący pracownik).
// employee.id = id z adminEmployeesMock.
// spots = wolne miejsca, queue = obciążenie kolejki, delay = opóźnienie w minutach.
// Docelowo zastąpić odpowiedzią z API, zachowując ten sam kształt obiektów.
// lengthHistory ma kształt odpowiedzi GET /api/institutions/{id}/queue-length-history
// i jest używane tylko, gdy kolejka nie ma prawdziwych service.id i service.institution_id.

const mockLengthHistory = [
    [7, 2], [7, 4], [8, 6], [8, 9], [9, 12], [9, 10], [10, 8], [11, 11], [12, 7], [13, 5], [14, 3],
].map(([hourUtc, queue_length], index) => ({
    service_id: null,
    queue_date: "2026-12-10",
    queue_length,
    recorded_at: `2026-12-10T${String(hourUtc).padStart(2, "0")}:${String(index * 5).padStart(2, "0")}:00`,
}));

export const adminQueuesMock = [
    {
        id: 1,
        service: {
            name: "Konsultacja ogólna",
            standard_duration: 20,
            description: "Konsultacja lekarska obejmująca ocenę stanu zdrowia, diagnozę, poradę medyczną i zalecenia dotyczące leczenia.",
        },
        spots: 10,
        queue: 10,
        delay: 5,
        lengthHistory: mockLengthHistory,
        stats: {
            inService: 1,
            waiting: 10,
            missed: 3,
            cancelled: 1,
            maxQueueLength: 31,
        },
        employee: {
            id: 1,
            first_name: "Emma",
            last_name: "Ficher",
            title: "dr",
            room: "305 A",
            profile_image: null,
        },
    },
    {
        id: 2,
        service: {
            name: "Konsultacja ogólna",
            standard_duration: 20,
            description: "Konsultacja lekarska obejmująca ocenę stanu zdrowia, diagnozę, poradę medyczną i zalecenia dotyczące leczenia.",
        },
        spots: 10,
        queue: 5,
        delay: 0,
        lengthHistory: mockLengthHistory,
        stats: {
            inService: 1,
            waiting: 4,
            missed: 0,
            cancelled: 0,
            maxQueueLength: 20,
        },
        employee: {
            id: 2,
            first_name: "Zuzanna",
            last_name: "Ficher",
            title: "dr",
            room: "306 B",
            profile_image: null,
        },
    },
    {
        id: 3,
        service: {
            name: "Badanie krwi",
            standard_duration: 10,
            description: "Pobranie próbki krwi do analizy laboratoryjnej i rutynowych badań profilaktycznych.",
        },
        spots: 18,
        queue: 4,
        delay: 0,
        lengthHistory: mockLengthHistory,
        stats: {
            inService: 1,
            waiting: 3,
            missed: 1,
            cancelled: 0,
            maxQueueLength: 25,
        },
        employee: {
            id: 3,
            first_name: "Jan",
            last_name: "Kowalski",
            title: "",
            room: "101",
            profile_image: null,
        },
    },
];
