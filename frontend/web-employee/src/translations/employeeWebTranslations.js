import { employeePanelTranslations } from "../../../client/src/translations/employeePanelTranslations";
import { employeeTranslations } from "../../../client/src/translations/employeeTranslations";
import { appointmentsTranslations } from "../../../client/src/translations/appointmentsTranslations";
import { queueTranslations } from "../../../client/src/translations/queueTranslations";
import { legalTranslations } from "../../../client/src/translations/legalTranslations";
import { helpTranslations } from "../../../client/src/translations/helpTranslations";

// Z plików aplikacji klienta bierzemy tylko potrzebne klucze, aby nie nadpisać tekstów panelu.
const pick = (source, keys) => Object.fromEntries(["en", "pl"].map(lang => [lang, Object.fromEntries(keys.map(key => [key, source[lang][key]]))]));

// Teksty, których nie ma w aplikacji mobilnej ani w panelu administratora.
const own = {
    en: {
        webLoginTagline: "Serve your clients on time",
        webLoginDescription: "Employee panel: your queue, current appointment and work statistics in one place.",
        empRole: "Employee", empNavStatistic: "Statistic", empNavProfile: "Profile",
        empQueueSub: "Your queue for today", empShiftEndedSub: "Your shift has ended", empMyQueue: "My Queue",
        empAppointmentSub: "Appointment in progress", empNoAppointmentSub: "No appointment in progress",
        empUpNext: "Up Next", empViewQueue: "View Queue", empGoToQueue: "Go To Queue",
        empStartedAt: "Started at", empPlanned: "planned", empStatisticSub: "Your work statistic",
        empInstitutionSub: "Your workplace", empProfileSub: "Your personal information and working hours",
        empSettingsSub: "Account settings", empStatusActive: "Active", empStatusOffline: "Off shift",
        empHelpText: "Have a question? Write to us at office@qast.com or fill out the form below. The message opens in your e-mail program.",
        empMessage: "Message", empMessagePlaceholder: "Describe your problem", empSend: "Send", empMessageMissing: "Write a message first.",
        empDeleteTitle: "Delete your account?", empDeleteText: "Your account and all its data will be removed. This action cannot be undone. Are you sure you want to delete it?",
        empAccountDeleted: "Your account has been deleted.", empNoAppointments: "No appointments today",
    },
    pl: {
        webLoginTagline: "Obsługuj klientów na czas",
        webLoginDescription: "Panel pracownika: Twoja kolejka, bieżąca wizyta i statystyki pracy w jednym miejscu.",
        empRole: "Pracownik", empNavStatistic: "Statystyki", empNavProfile: "Profil",
        empQueueSub: "Twoja kolejka na dziś", empShiftEndedSub: "Twoja zmiana się zakończyła", empMyQueue: "Moja kolejka",
        empAppointmentSub: "Wizyta w toku", empNoAppointmentSub: "Brak wizyty w toku",
        empUpNext: "Następni klienci", empViewQueue: "Zobacz kolejkę", empGoToQueue: "Przejdź do kolejki",
        empStartedAt: "Rozpoczęto o", empPlanned: "planowo", empStatisticSub: "Statystyki Twojej pracy",
        empInstitutionSub: "Twoje miejsce pracy", empProfileSub: "Twoje dane i godziny pracy",
        empSettingsSub: "Ustawienia konta", empStatusActive: "Aktywny", empStatusOffline: "Poza zmianą",
        empHelpText: "Masz pytanie? Napisz do nas na office@qast.com albo wypełnij formularz poniżej. Wiadomość otworzy się w programie pocztowym.",
        empMessage: "Wiadomość", empMessagePlaceholder: "Opisz problem", empSend: "Wyślij", empMessageMissing: "Najpierw wpisz wiadomość.",
        empDeleteTitle: "Usunąć konto?", empDeleteText: "Twoje konto i wszystkie jego dane zostaną usunięte. Tej operacji nie można cofnąć. Czy na pewno chcesz je usunąć?",
        empAccountDeleted: "Konto zostało usunięte.", empNoAppointments: "Brak wizyt na dziś",
    },
};

export const employeeWebTranslations = [
    employeePanelTranslations, employeeTranslations, legalTranslations, helpTranslations,
    pick(appointmentsTranslations, ["cancelAppointment", "appointmentCancelled", "modalTitleAppointment"]),
    pick(queueTranslations, ["tryAgain"]),
    own,
];
