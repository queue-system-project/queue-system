// Imię klienta albo numer w kolejce: pracownik widzi profil tylko obsługiwanego klienta.
export const clientName = (row, t) =>
    [row.client?.first_name, row.client?.last_name].filter(Boolean).join(" ") || t.clientInQueue.replace("{n}", row.position ?? "–");
