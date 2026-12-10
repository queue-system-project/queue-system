// Ustawienia ofert wysyłanych klientom w kolejce.
// Backend: GET/PUT /api/institutions/{id}/settings
//   confirmation_time_minutes  -> arrivalConfirmation.trigger_minutes
//   client_response_minutes    -> response_minutes
//   urgent_offer_{5,10,15}_enabled -> offsets (5, 10, 15)
// Backend ma jedno wspólne ustawienie dla ofert; ekrany trzymają je osobno
// zgodnie z designem. Docelowo zastąpić odpowiedzią z API.

export const OFFER_KEYS = ["arrivalConfirmation", "spotAvailable", "lastChance"];

// Przesunięcia w minutach; 0 = "teraz".
export const OFFSET_OPTIONS = [0, 5, 10, 15];

// Czas na potwierdzenie przybycia przed wizytą (min).
export const TRIGGER_OPTIONS = [5, 10, 15, 20, 25, 30, 45, 60];

// Czas na odpowiedź klienta (min), zakres jak w backendzie (1–60).
export const RESPONSE_OPTIONS = [1, 2, 3, 4, 5, 10, 15, 30, 60];

export const adminOffersMock = {
    arrivalConfirmation: { trigger_minutes: 20, response_minutes: 2 },
    spotAvailable: { offsets: [0, 5, 10, 15], response_minutes: 2 },
    lastChance: { offsets: [0, 5, 10, 15], response_minutes: 2 },
};
