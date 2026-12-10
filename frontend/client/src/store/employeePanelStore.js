// Panel korzysta z kontraktów personelu; identyfikatory wizyt pochodzą z serwera.
import { useEffect, useSyncExternalStore } from "react";
import { getStaffContext, getEmployee, getEmployeeServices, getEmployeeWorkingHours,
    getInstitutionHolidays, getServiceQueue, getEmployeeAppointments, getEmployeeDashboard,
    getEmployeeAnalytics, getClient, startVisit, endVisit, cancelVisit, markMissed } from "../api/employee/employeeApi";
import { openRealtimeSocket } from "../api/realtime/realtimeSocket";
import { toDateKey } from "../utils/employee/shift";

const empty = () => ({ status: "idle", error: null, userId: null, employee: null,
    memberships: [], entries: [], current: null, stats: {}, live: null, hourlyLoad: [] });
let state = empty();
let generation = 0;
let refreshVersion = 0;
let services = {};
let closeSockets = [];
let timer = null;
let loading = null;
const listeners = new Set();
const publish = patch => { state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const snapshot = () => state;
const active = ["waiting", "confirmed", "in_service"];

export async function refreshEmployeeQueue() {
    const employee = state.employee;
    if (!employee) return;
    const token = generation;
    const version = ++refreshVersion;
    const [queues, history, dashboard, analytics] = await Promise.all([
        Promise.all(Object.keys(services).map(getServiceQueue)),
        getEmployeeAppointments(employee.id, toDateKey()),
        getEmployeeDashboard(employee.id), getEmployeeAnalytics(employee.id),
    ]);
    // Kontakt odczytujemy wyłącznie dla bieżącego klienta, bez trwałego cache po zakończeniu wizyty.
    const currentClient = dashboard.current_visit?.client_id
        ? await getClient(dashboard.current_visit.client_id).catch(() => null) : null;
    if (token !== generation || version !== refreshVersion) return;
    const byId = Object.fromEntries(history.map(row => [row.id, row]));
    queues.flat().filter(row => row.queue_date === dashboard.date &&
        (!row.employee_id || row.employee_id === employee.id)).forEach(row => {
        byId[row.id] = { ...byId[row.id], ...Object.fromEntries(Object.entries(row).filter(([,v]) => v != null)) };
    });
    const currentVisit = dashboard.current_visit;
    const entries = Object.values(byId).map(row => ({
        id: row.id, raw_status: row.status, status: row.status === "done" ? "completed" : row.status,
        position: row.queue_position, service: services[row.service_id] ?? { id: row.service_id, name: row.service_name ?? "" },
        client: { id: row.client_id, first_name: row.client_first_name, last_name: row.client_last_name,
            ...(currentVisit?.queue_entry_id === row.id ? currentClient ?? {} : {}) },
        client_id: row.client_id, note: row.client_note ?? null,
        start: row.scheduled_at ?? row.estimated_start_at, delay: row.delay_time ?? 0,
        visit_id: row.visit_id ?? (currentVisit?.queue_entry_id === row.id ? currentVisit.id : null),
        started_at: currentVisit?.queue_entry_id === row.id ? currentVisit.actual_start : null,
    })).sort((a,b) => (a.position ?? 1e9) - (b.position ?? 1e9) || String(a.start).localeCompare(String(b.start)));
    // Trwająca wizyta pozostaje dostępna po północy, niezależnie od filtra dzisiejszej kolejki.
    if (currentVisit && !entries.some(row => row.id === currentVisit.queue_entry_id)) entries.push({
        id: currentVisit.queue_entry_id, raw_status: "in_service", status: "in_service",
        visit_id: currentVisit.id, started_at: currentVisit.actual_start,
        client: { id: currentVisit.client_id, ...(currentClient ?? {}) }, client_id: currentVisit.client_id,
        service: services[currentVisit.service_id] ?? { id: currentVisit.service_id, name: "" },
    });
    const own = analytics.employees.find(row => row.employee_id === employee.id);
    const count = value => entries.filter(row => row.raw_status === value).length;
    publish({ entries, current: entries.find(row => row.raw_status === "in_service") ?? null, error: null,
        employee: { ...employee, shift_active: own?.shift_active ?? false },
        stats: { queueLoad: entries.filter(row => active.includes(row.raw_status)).length,
            totalToday: dashboard.entries_total, delayMinutes: Math.max(0,...entries.filter(row => active.includes(row.raw_status)).map(row => row.delay ?? 0)),
            maxDelayMinutes: Math.max(0,...entries.map(row => row.delay ?? 0)),
            inService: count("in_service"), waiting: count("waiting"), confirmed: count("confirmed"),
            missed: count("missed"), skipped: count("skipped"), cancelled: count("cancelled") },
        live: { confirmed: own?.completed ?? 0, avgServiceMinutes: own?.average_visit_minutes,
            workMinutes: own?.work_minutes, idleMinutes: own?.idle_minutes },
        hourlyLoad: analytics.visits_started_by_hour.map(row => ({ hour: row.hour, value: row.visits_started })),
    });
}
const scheduleRefresh = () => {
    clearTimeout(timer);
    const token = generation;
    timer = setTimeout(() => refreshEmployeeQueue().catch(error => {
        if (token === generation) publish({ error: error.message });
    }), 300);
};
export async function loadEmployeePanel(user, { force = false, membershipId = null } = {}) {
    if (!user?.id) return;
    if (!force && state.userId === user.id && ["loading", "ready", "choose_institution"].includes(state.status)) return loading;
    closeSockets.forEach(close => close()); closeSockets = [];
    const token = ++generation;
    services = {};
    publish({ ...empty(), status: "loading", userId: user.id });
    loading = (async () => {
        try {
            const context = await getStaffContext();
            if (token !== generation) return;
            const memberships = context.memberships;
            if (!memberships.length) { publish({ status: "not_employee" }); return; }
            publish({ memberships });
            const record = membershipId ? memberships.find(row => row.employee_id === membershipId)
                : memberships.length === 1 ? memberships[0] : null;
            if (!record) { publish({ status: "choose_institution" }); return; }
            const [employee, serviceList, hours, holidays] = await Promise.all([
                getEmployee(record.employee_id), getEmployeeServices(record.employee_id),
                getEmployeeWorkingHours(record.employee_id), getInstitutionHolidays(record.institution_id),
            ]);
            if (token !== generation) return;
            services = Object.fromEntries(serviceList.map(row => [row.id, row]));
            publish({ employee: { ...employee, profile_image: user.profile_image,
                working_hours: hours.intervals ?? [], holidays: holidays.map(row => row.holiday_date), services: serviceList } });
            await refreshEmployeeQueue();
            if (token !== generation) return;
            closeSockets = Object.keys(services).map(id => openRealtimeSocket(`/ws/queue/${id}`, message => {
                if (message?.type === "queue_snapshot") scheduleRefresh();
            }));
            publish({ status: "ready" });
        } catch (error) { if (token === generation) publish({ status: "error", error: error.message }); }
    })();
    return loading;
}
export function resetEmployeePanel() {
    generation++; refreshVersion++;
    clearTimeout(timer); timer = null;
    closeSockets.forEach(close => close()); closeSockets = []; services = {}; loading = null;
    publish(empty());
}
export async function startAppointment(id) {
    const row = state.entries.find(item => item.id === id);
    if (row?.raw_status !== "confirmed") throw new Error("Only confirmed appointments can start");
    await startVisit(id, state.employee.id); await refreshEmployeeQueue();
}
const finish = async (id, action) => {
    // Odświeżenie pozwala zakończyć wizytę rozpoczętą na innym urządzeniu.
    await refreshEmployeeQueue();
    const row = state.entries.find(item => item.id === id);
    if (!row?.visit_id) throw new Error("Active visit is no longer available");
    await action(row.visit_id, state.employee.id); await refreshEmployeeQueue();
};
export const endAppointment = id => finish(id, endVisit);
export const cancelAppointment = id => finish(id, cancelVisit);
export async function markClientMissed(id) {
    if (state.entries.find(row => row.id === id)?.raw_status !== "confirmed") throw new Error("Only confirmed appointments can be marked missed");
    await markMissed(id, state.employee.id); await refreshEmployeeQueue();
}
export function useEmployeePanel(user) {
    const panel = useSyncExternalStore(subscribe, snapshot, snapshot);
    useEffect(() => { if (["employee", "admin"].includes(user?.role)) loadEmployeePanel(user); }, [user]);
    return panel;
}
