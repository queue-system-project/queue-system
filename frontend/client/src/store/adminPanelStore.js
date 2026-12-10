import { useSyncExternalStore } from "react";
import * as api from "../api/admin/adminApi";
import { getStaffContext, getEmployeeWorkingHours } from "../api/employee/employeeApi";
import { openRealtimeSocket } from "../api/realtime/realtimeSocket";

// Magazyn jest wspólny dla ekranów, ale nigdy dla dwóch zalogowanych kont.
const empty = () => ({ status: "idle", error: null, userId: null, institution: null, memberships: [],
    employees: [], services: [], queues: [], appointments: [], categories: [], settings: {}, dashboard: null });
let state = empty();
let generation = 0;
let version = 0;
let closeSockets = new Map();
let timer = null;
const listeners = new Set();
const publish = patch => { state = { ...state, ...patch }; listeners.forEach(fn => fn()); };
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const snapshot = () => state;
export const useAdminPanel = () => useSyncExternalStore(subscribe, snapshot, snapshot);

// Dodanie lub usunięcie usługi zmienia subskrypcje bez ponownego logowania.
function syncSockets(services) {
    const ids = new Set(services.map(row => row.id));
    const token = generation;
    for (const [id, close] of closeSockets) if (!ids.has(id)) { close(); closeSockets.delete(id); }
    for (const id of ids) if (!closeSockets.has(id)) closeSockets.set(id, openRealtimeSocket(`/ws/queue/${id}`, () => {
        if (token !== generation) return;
        clearTimeout(timer);
        timer = setTimeout(() => refreshAdminPanel().catch(error => {
            if (token === generation) publish({ error: error.message });
        }), 300);
    }));
}

export async function refreshAdminPanel() {
    if (!state.institution?.id) return;
    const id = state.institution.id;
    const token = generation;
    const requestVersion = ++version;
    const [institution, schedule, settings, dashboard, analytics, rawServices, rawEmployees, categories] = await Promise.all([
        api.readInstitution(id), api.readSchedule(id), api.readSettings(id), api.readDashboard(id),
        api.readAnalytics(id), api.readServices(id), api.readEmployees(id), api.readCategories(),
    ]);
    const [rows, hours] = await Promise.all([api.readAppointments(id, dashboard.date),
        Promise.all(rawEmployees.map(row => getEmployeeWorkingHours(row.id)))]);
    if (token !== generation || requestVersion !== version) return;
    const employees = rawEmployees.map((row, index) => {
        const metrics = analytics.employees.find(item => item.employee_id === row.id);
        return { ...row, working_hours: hours[index].intervals, inherits_institution: hours[index].inherits_institution,
            status: !metrics?.shift_active ? "offline" : rows.some(item => item.employee_id === row.id && item.status === "in_service") ? "active" : "idle",
            shift_active: metrics?.shift_active, metrics };
    });
    const services = rawServices.filter(row => row.is_active !== false).map(row => {
        const metrics = analytics.services.find(item => item.service_id === row.id);
        return { ...row, spots: metrics?.queue_capacity_remaining ?? null,
            queue: metrics?.active_queue ?? 0, delay: metrics?.max_delay_minutes ?? 0, metrics };
    });
    const appointments = rows.map(row => ({ ...row, queue_id: row.service_id,
        status: row.status === "done" ? "completed" : row.status,
        service: services.find(item => item.id === row.service_id) ?? { id: row.service_id, name: row.service_name },
        client: { id: row.client_id, first_name: row.client_first_name, last_name: row.client_last_name },
        start: row.scheduled_at ?? row.estimated_start_at, note: row.client_note }));
    // Kolejka należy do usługi. Nie mnożymy jej pojemności przez liczbę pracowników.
    const queues = services.map(service => {
        const assigned = employees.filter(row => row.service_ids.includes(service.id));
        const counts = service.metrics?.status_counts ?? {};
        return { id: service.id, service, employees: assigned,
            employee: { first_name: assigned.map(row => `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim()).join(", "), room: "" },
            queue: service.queue, spots: service.spots, delay: service.delay,
            stats: { inService: counts.in_service ?? 0, waiting: counts.waiting ?? 0, confirmed: counts.confirmed ?? 0,
                missed: counts.missed ?? 0, skipped: counts.skipped ?? 0, cancelled: counts.cancelled ?? 0,
                maxQueueLength: service.max_queue_length } };
    });
    const currentInstitution = { ...institution, working_hours: schedule.intervals, schedule,
        category: categories.find(row => row.id === institution.category_id)?.name ?? institution.category_name };
    if (state.status === "ready") syncSockets(services);
    publish({ institution: currentInstitution, employees, services, appointments, queues, categories, settings, error: null,
        dashboard: { institution: currentInstitution, date: dashboard.date,
            clients: { total: dashboard.clients_total, waiting: dashboard.waiting },
            employees: { total: dashboard.employees, active: employees.filter(row => row.status === "active").length,
                idle: employees.filter(row => row.status === "idle").length },
            appointments: { completed: dashboard.status_counts.done ?? 0, avgDelayMinutes: dashboard.average_delay_minutes,
                inProgress: dashboard.in_service, missed: dashboard.status_counts.missed ?? 0, cancelled: dashboard.status_counts.cancelled ?? 0 },
            services: { total: dashboard.services, avgServiceMinutes: dashboard.average_visit_minutes },
            appointmentsOverTime: analytics.visits_started_by_hour.map(row => ({ label: row.hour, value: row.visits_started })),
            employeeLoad: analytics.employees.map(row => ({ id: row.employee_id, name: `${row.first_name ?? ""} ${row.last_name ?? ""}`, value: row.active_queue })).sort((a,b) => b.value - a.value) } });
}
export async function loadAdminPanel(user, institutionId = null) {
    if (!user?.id || user.role !== "admin") return;
    if (!institutionId && state.userId === user.id && ["ready", "loading", "choose_institution"].includes(state.status)) return;
    resetAdminPanel();
    const token = generation;
    publish({ userId: user.id, status: "loading" });
    try {
        const { memberships } = await getStaffContext();
        if (token !== generation) return;
        const unique = [...new Map(memberships.map(row => [row.institution_id, row])).values()];
        publish({ memberships: unique });
        const selected = institutionId ? unique.find(row => row.institution_id === institutionId) : unique.length === 1 ? unique[0] : null;
        if (!selected) { publish({ status: unique.length ? "choose_institution" : "no_access" }); return; }
        publish({ institution: { id: selected.institution_id } });
        await refreshAdminPanel();
        if (token !== generation) return;
        syncSockets(state.services);
        publish({ status: "ready" });
    } catch (error) { if (token === generation) publish({ status: "error", error: error.message }); }
}
export function resetAdminPanel() {
    generation++; version++; clearTimeout(timer); closeSockets.forEach(close => close()); closeSockets = new Map();
    publish(empty());
}
