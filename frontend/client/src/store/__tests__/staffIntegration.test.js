import * as api from "../../api/employee/employeeApi";
import * as adminApi from "../../api/admin/adminApi";
import { loadEmployeePanel, resetEmployeePanel, useEmployeePanel, startAppointment, endAppointment, markClientMissed } from "../employeePanelStore";
import { loadAdminPanel, resetAdminPanel, useAdminPanel } from "../adminPanelStore";

jest.mock("react", () => ({ useEffect: jest.fn(), useSyncExternalStore: (_, snapshot) => snapshot() }));
jest.mock("../../api/realtime/realtimeSocket", () => ({ openRealtimeSocket: jest.fn(() => jest.fn()) }));
jest.mock("../../utils/employee/shift", () => ({ toDateKey: () => "2026-12-10" }));
jest.mock("../../api/employee/employeeApi", () => Object.fromEntries([
    "getStaffContext", "getEmployee", "getEmployeeServices", "getEmployeeWorkingHours", "getInstitutionHolidays",
    "getServiceQueue", "getEmployeeAppointments", "getEmployeeDashboard", "getEmployeeAnalytics",
    "getClient", "startVisit", "endVisit", "cancelVisit", "markMissed",
].map(key => [key, jest.fn()])));
jest.mock("../../api/admin/adminApi", () => Object.fromEntries([
    "readInstitution", "readSchedule", "readSettings", "readDashboard", "readAnalytics", "readServices", "readEmployees", "readCategories", "readAppointments",
].map(key => [key, jest.fn()])));

const user = { id: "user", role: "employee" };
const membership = { employee_id: "employee", institution_id: "institution", institution_name: "Przychodnia" };
const dashboard = { date: "2026-12-10", entries_total: 3, clients_total: 3, employees: 1, services: 1,
    status_counts: { done: 1, skipped: 1 }, waiting: 1, in_service: 0, current_visit: null };
const analytics = { employees: [{ employee_id: "employee", first_name: "Jan", last_name: "Kowalski", completed: 1, shift_active: true, work_minutes: null, idle_minutes: null }],
    services: [{ service_id: "service", active_queue: 1, queue_capacity_remaining: 9, status_counts: { confirmed: 1, skipped: 1 } }],
    visits_started_by_hour: [{ hour: "09:00", visits_started: 1 }] };
const entry = status => ({ id: "entry", status, employee_id: "employee", client_id: "client", service_id: "service", queue_date: "2026-12-10", client_first_name: "Anna", visit_id: "visit" });

beforeEach(() => {
    resetEmployeePanel(); resetAdminPanel(); jest.clearAllMocks();
    api.getClient.mockResolvedValue({ id: "client" });
    api.getStaffContext.mockResolvedValue({ memberships: [membership] });
    api.getEmployee.mockResolvedValue({ id: "employee", institution_id: "institution" });
    api.getEmployeeServices.mockResolvedValue([{ id: "service", name: "Badanie" }]);
    api.getEmployeeWorkingHours.mockResolvedValue({ intervals: [] });
    api.getInstitutionHolidays.mockResolvedValue([]);
    api.getServiceQueue.mockResolvedValue([]);
    api.getEmployeeAppointments.mockResolvedValue([entry("confirmed")]);
    api.getEmployeeDashboard.mockResolvedValue(dashboard);
    api.getEmployeeAnalytics.mockResolvedValue(analytics);
});
afterEach(() => { resetEmployeePanel(); resetAdminPanel(); });

test("rozpoczęcie i ręczna nieobecność wymagają potwierdzenia", async () => {
    api.getEmployeeAppointments.mockResolvedValue([entry("waiting")]);
    await loadEmployeePanel(user);
    await expect(startAppointment("entry")).rejects.toThrow();
    await expect(markClientMissed("entry")).rejects.toThrow();
    expect(api.startVisit).not.toHaveBeenCalled();
    expect(api.markMissed).not.toHaveBeenCalled();
});
test("po ponownym wejściu identyfikator wizyty jest pobierany z API", async () => {
    api.getEmployeeAppointments.mockResolvedValue([entry("in_service")]);
    api.getEmployeeDashboard.mockResolvedValue({ ...dashboard, current_visit: { id: "visit", queue_entry_id: "entry", actual_start: "2026-12-10T09:00:00Z" } });
    await loadEmployeePanel(user);
    await endAppointment("entry");
    expect(api.endVisit).toHaveBeenCalledWith("visit", "employee");
    expect(useEmployeePanel(user).current.started_at).toBe("2026-12-10T09:00:00Z");
});
test("trwająca wizyta jest dostępna również po zmianie dnia", async () => {
    api.getEmployeeAppointments.mockResolvedValue([]);
    api.getEmployeeDashboard.mockResolvedValue({ ...dashboard, current_visit: { id: "old-visit", queue_entry_id: "yesterday", service_id: "service", client_id: "client" } });
    await loadEmployeePanel(user);
    await endAppointment("yesterday");
    expect(api.endVisit).toHaveBeenCalledWith("old-visit", "employee");
});
test("kilka przypisań wymaga jawnego wyboru instytucji", async () => {
    api.getStaffContext.mockResolvedValue({ memberships: [membership, { ...membership, employee_id: "other", institution_id: "other" }] });
    await loadEmployeePanel(user);
    expect(useEmployeePanel(user).status).toBe("choose_institution");
    expect(api.getEmployee).not.toHaveBeenCalled();
});
test("odpowiedź po wylogowaniu nie przywraca danych poprzedniego konta", async () => {
    let resolve;
    api.getStaffContext.mockReturnValue(new Promise(done => { resolve = done; }));
    const loading = loadEmployeePanel(user);
    resetEmployeePanel();
    resolve({ memberships: [membership] });
    await loading;
    expect(useEmployeePanel(user).userId).toBeNull();
    expect(api.getEmployee).not.toHaveBeenCalled();
});
test("skipped pozostaje odrębne od missed, a wykres przedstawia wizyty", async () => {
    api.getEmployeeAppointments.mockResolvedValue([entry("skipped")]);
    await loadEmployeePanel(user);
    const panel = useEmployeePanel(user);
    expect(panel.entries[0].status).toBe("skipped");
    expect(panel.stats.missed).toBe(0);
    expect(panel.stats.skipped).toBe(1);
    expect(panel.hourlyLoad).toEqual([{ hour: "09:00", value: 1 }]);
});
test("administrator pokazuje wspólną pojemność usługi bez mnożenia przez personel", async () => {
    adminApi.readInstitution.mockResolvedValue({ id: "institution" });
    adminApi.readSchedule.mockResolvedValue({ intervals: [], holidays: [], enabled: true });
    adminApi.readSettings.mockResolvedValue({});
    adminApi.readDashboard.mockResolvedValue(dashboard);
    adminApi.readAnalytics.mockResolvedValue(analytics);
    adminApi.readServices.mockResolvedValue([{ id: "service", name: "Badanie", max_queue_length: 10 }]);
    adminApi.readEmployees.mockResolvedValue([{ id: "employee", service_ids: ["service"] }, { id: "other", service_ids: ["service"] }]);
    adminApi.readCategories.mockResolvedValue([]);
    adminApi.readAppointments.mockResolvedValue([entry("confirmed")]);
    await loadAdminPanel({ ...user, role: "admin" });
    const panel = useAdminPanel();
    expect(panel.status).toBe("ready");
    expect(panel.queues).toHaveLength(1);
    expect(panel.queues[0].spots).toBe(9);
    expect(panel.queues[0].employees).toHaveLength(2);
    expect(panel.appointments[0].status).toBe("confirmed");
    expect(panel.dashboard.appointmentsOverTime).toEqual([{ label: "09:00", value: 1 }]);
});
