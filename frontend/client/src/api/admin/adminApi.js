import { authorizedRequest as request } from "../authorizedRequest";

// Każde wywołanie administracyjne zawiera wybraną instytucję lub identyfikator jej zasobu.
export const readInstitution = id => request(`/api/institutions/${id}`);
export const readSchedule = id => request(`/api/institutions/${id}/schedule`);
export const readSettings = id => request(`/api/institutions/${id}/settings`);
export const readDashboard = id => request(`/api/institutions/${id}/dashboard`);
export const readAnalytics = id => request(`/api/institutions/${id}/analytics`);
export const readCategories = () => request("/api/categories");
export const readServices = id => request(`/api/institutions/${id}/services`);
export const readEmployees = async id => (await request("/api/employees")).filter(row => row.institution_id === id);
export async function readAppointments(id, day) {
    const rows = [];
    for (let offset = 0; ; offset += 100) {
        const page = await request(`/api/institutions/${id}/appointments?day=${day}&limit=100&offset=${offset}`);
        rows.push(...page);
        if (page.length < 100) return rows;
    }
}
export const saveService = (institutionId, id, values) => {
    const body = Object.fromEntries(["name", "description", "standard_duration", "max_queue_length", "is_active"]
        .filter(key => values[key] !== undefined).map(key => [key, values[key]]));
    return id ? request(`/api/services/${id}`, "PUT", body)
        : request("/api/services", "POST", { ...body, institution_id: institutionId });
};
export const deleteService = id => request(`/api/services/${id}`, "DELETE");
export const deleteEmployee = id => request(`/api/employees/${id}`, "DELETE");
export const saveEmployee = (id, values) => request(`/api/employees/${id}`, "PUT", {
    employee_status: values.employee_status, service_ids: values.service_ids, room: values.room,
});
// Nowy pracownik to istniejące konto: najpierw wyszukanie po dokładnym e-mailu, potem przypisanie.
export const findUserByEmail = (institutionId, email) =>
    request(`/api/institutions/${institutionId}/user-lookup?email=${encodeURIComponent(email)}`);
export const createEmployee = (institutionId, values) => request("/api/employees", "POST", {
    user_id: values.user_id, institution_id: institutionId, service_ids: values.service_ids, room: values.room,
});
export const saveEmployeeHours = (id, intervals) => request(`/api/employees/${id}/working-hours`, "PUT", { intervals });
export const saveEmployeeServices = (id, service_ids) => request(`/api/employees/${id}/services`, "PUT", { service_ids });
export const saveInstitution = (id, values) => request(`/api/institutions/${id}`, "PATCH",
    Object.fromEntries(["name", "description", "address", "phone", "email", "category_id", "latitude", "longitude"]
        .filter(key => values[key] !== undefined).map(key => [key, values[key]])));
export const saveSchedule = (id, schedule) => request(`/api/institutions/${id}/working-hours`, "PUT", schedule);
export const saveSettings = (id, values) => request(`/api/institutions/${id}/settings`, "PUT", values);
export const addHoliday = (id, values) => request(`/api/institutions/${id}/holidays`, "POST", values);
