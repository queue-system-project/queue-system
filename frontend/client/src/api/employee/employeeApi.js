import { authorizedRequest } from "../authorizedRequest";

// Panel pracownika: profil, kolejka usług i akcje wizyty.

// Aktywne przypisania pochodzą z chronionego kontekstu, bez skanowania wszystkich kont.
export const getStaffContext = () => authorizedRequest("/api/employees/me");
export const getEmployeeDashboard = id => authorizedRequest(`/api/employees/${id}/dashboard`);
export const getEmployeeAnalytics = id => authorizedRequest(`/api/employees/${id}/analytics`);
export async function getEmployeeAppointments(id, day) {
    const rows = [];
    for (let offset = 0; ; offset += 100) {
        const page = await authorizedRequest(`/api/employees/${id}/appointments?day=${day}&limit=100&offset=${offset}`);
        rows.push(...page);
        if (page.length < 100) return rows;
    }
}

export const getEmployee = employeeId =>
    authorizedRequest(`/api/employees/${employeeId}`);

// Pełne dane (pokój, instytucja). Na lokalnym SQLite endpoint nie działa (to_char z Postgresa),
// więc błąd nie może blokować panelu.
export const getEmployeeDetails = employeeId =>
    authorizedRequest(`/api/employees/${employeeId}/details`);

export const getEmployeeServices = employeeId =>
    authorizedRequest(`/api/employees/${employeeId}/services`);

export const getEmployeeWorkingHours = employeeId =>
    authorizedRequest(`/api/employees/${employeeId}/working-hours`);

export const getInstitutionHolidays = institutionId =>
    authorizedRequest(`/api/institutions/${institutionId}/holidays`);

// Aktywne wpisy kolejki usługi (waiting / confirmed / in_service).
export const getServiceQueue = serviceId =>
    authorizedRequest(`/api/queue/service/${serviceId}`);

// Historia wpisów instytucji z danego dnia; pracownik widzi tylko swoje
// (przypisane do niego lub oznaczone przez niego jako nieobecne).
export const getQueueHistory = (institutionId, day) =>
    authorizedRequest(`/api/institutions/${institutionId}/queue-history?day=${day}&limit=100`);

// Historia długości kolejki usługi z danego dnia (domyślnie dziś), chronologicznie.
export const getQueueLengthHistory = (institutionId, serviceId, day) =>
    authorizedRequest(
        `/api/institutions/${institutionId}/queue-length-history?service_id=${serviceId}${day ? `&day=${day}` : ""}`
    );

// Profil klienta: pracownik dostaje go tylko dla klienta, którego właśnie obsługuje.
export const getClient = clientId =>
    authorizedRequest(`/api/users/${clientId}`);

export const getEmployeeStatistics = (employeeId, reportDate) =>
    authorizedRequest(
        `/api/statistics/employee/${employeeId}${reportDate ? `?report_date=${reportDate}` : ""}`
    );

export const startVisit = (queueEntryId, employeeId) =>
    authorizedRequest("/api/visit/start", "POST", {
        queue_entry_id: queueEntryId,
        employee_id: employeeId,
    });

export const endVisit = (visitId, employeeId) =>
    authorizedRequest("/api/visit/end", "POST", { visit_id: visitId, employee_id: employeeId });

export const cancelVisit = (visitId, employeeId) =>
    authorizedRequest("/api/visit/cancel", "POST", { visit_id: visitId, employee_id: employeeId });

export const markMissed = (queueEntryId, employeeId) =>
    authorizedRequest("/api/queue/missed", "POST", {
        queue_entry_id: queueEntryId,
        employee_id: employeeId,
    });
