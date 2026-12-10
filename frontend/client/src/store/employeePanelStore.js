// Stan panelu pracownika z API: profil, dzisiejsza kolejka jego usług, statystyki dnia.
// Wspólny dla ekranów Home / Kolejka / Wizyta / Szczegóły klienta; odświeżany przez
// WebSocket /ws/queue/{service_id} oraz po każdej akcji wizyty.

import { useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
    cancelVisit,
    endVisit,
    findEmployeeByUser,
    getClient,
    getEmployee,
    getEmployeeDetails,
    getEmployeeServices,
    getEmployeeStatistics,
    getEmployeeWorkingHours,
    getInstitutionHolidays,
    getQueueHistory,
    getServiceQueue,
    markMissed,
    startVisit,
} from "../api/employee/employeeApi";
import { openRealtimeSocket } from "../api/realtime/realtimeSocket";
import { shortTime, toDateKey } from "../utils/employee/shift";

// Identyfikatory trwających wizyt (queue_entry_id -> visit_id). Backend zwraca visit_id
// tylko w odpowiedzi /api/visit/start, a /end i /cancel go wymagają.
// TODO(backend): zwracać visit_id we wpisie kolejki "in_service".
const VISITS_KEY = "employee_active_visits";

// Statusy backendu -> statusy wyświetlane w aplikacji (APPOINTMENT_STATUSES).
const STATUS_MAP = {
    waiting: "waiting",
    confirmed: "waiting",
    in_service: "in_service",
    done: "completed",
    cancelled: "cancelled",
    missed: "missed",
    skipped: "missed",
};
const ACTIVE = ["waiting", "confirmed", "in_service"];

// Daty z backendu bez strefy są w UTC.
const parseUtc = value => {
    if (!value) return null;
    const text = String(value);
    return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(text) ? text : `${text}Z`);
};

const EMPTY_STATS = { queueLoad: 0, delayMinutes: 0, inService: 0, waiting: 0, missed: 0, cancelled: 0 };

let state = {
    status: "idle", // idle | loading | ready | error | not_employee
    error: null,
    userId: null,
    employee: null,
    entries: [],
    current: null,
    stats: EMPTY_STATS,
    live: null,
    hourlyLoad: [],
};

const listeners = new Set();
const setState = patch => {
    state = { ...state, ...patch };
    listeners.forEach(listener => listener());
};

let services = {};
let visits = {};
const clients = {};
let rawEntries = [];
let closeSockets = [];
let refreshTimer = null;

const saveVisits = () => AsyncStorage.setItem(VISITS_KEY, JSON.stringify(visits)).catch(() => {});

async function loadVisits() {
    try {
        visits = JSON.parse((await AsyncStorage.getItem(VISITS_KEY)) || "{}") ?? {};
    } catch {
        visits = {};
    }
}

const toEntry = raw => {
    const service = services[raw.service_id] ?? {};
    const visit = visits[raw.id];
    const start = parseUtc(raw.scheduled_at ?? raw.estimated_start_at);

    return {
        id: raw.id,
        raw_status: raw.status,
        status: STATUS_MAP[raw.status] ?? raw.status,
        position: raw.queue_position ?? null,
        service: { id: raw.service_id, name: service.name ?? "", standard_duration: service.standard_duration ?? 0 },
        client: clients[raw.client_id] ?? { id: raw.client_id },
        client_id: raw.client_id,
        // client_note przychodzi tylko z historii dnia (TODO(backend): dodać do /api/queue/service).
        note: raw.client_note ?? null,
        start: start ? start.toISOString() : null,
        delay: raw.delay_time ?? 0,
        visit_id: visit?.visit_id ?? null,
        started_at: visit?.started_at ?? null,
    };
};

// Obciążenie kolejki w kolejnych godzinach zmiany (liczba wpisów zaplanowanych na daną godzinę).
// TODO(backend): brak endpointu z historycznym obciążeniem kolejki — liczone z dzisiejszych wpisów.
function buildHourlyLoad(entries, employee, now = new Date()) {
    const weekday = (now.getDay() + 6) % 7;
    const hours = (employee?.working_hours ?? []).filter(item => item.day_of_week === weekday);
    if (hours.length === 0) return [];

    const from = Math.min(...hours.map(item => Number(shortTime(item.start_time).slice(0, 2))));
    const to = Math.max(...hours.map(item => Math.ceil(Number(shortTime(item.end_time).replace(":", ".")))));

    const counts = {};
    entries.forEach(entry => {
        if (!entry.start) return;
        const hour = new Date(entry.start).getHours();
        counts[hour] = (counts[hour] ?? 0) + 1;
    });

    const result = [];
    for (let hour = from; hour < to; hour++) {
        result.push({ hour: `${hour}:00`, value: hour <= now.getHours() ? counts[hour] ?? 0 : null });
    }
    return result;
}

const buildStats = entries => {
    const count = status => entries.filter(item => item.status === status).length;
    const active = entries.filter(item => ACTIVE.includes(item.raw_status));

    return {
        queueLoad: active.length,
        delayMinutes: Math.max(0, ...active.map(item => item.delay ?? 0)),
        totalToday: entries.length,
        maxDelayMinutes: Math.max(0, ...entries.map(item => item.delay ?? 0)),
        inService: count("in_service"),
        waiting: count("waiting"),
        missed: count("missed"),
        cancelled: count("cancelled"),
    };
};

const publishEntries = () => {
    const entries = rawEntries
        .map(toEntry)
        .sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || String(a.start).localeCompare(String(b.start)));

    setState({
        entries,
        current: entries.find(item => item.raw_status === "in_service") ?? null,
        stats: buildStats(entries),
        hourlyLoad: buildHourlyLoad(entries, state.employee),
    });
};

// Dane klienta są dostępne dla pracownika tylko podczas obsługi.
async function loadCurrentClient() {
    const current = rawEntries.find(item => item.status === "in_service");
    if (!current || clients[current.client_id]?.loaded) return;

    try {
        const client = await getClient(current.client_id);
        clients[current.client_id] = { ...client, loaded: true };
        publishEntries();
    } catch {
        // Brak uprawnień / błąd sieci — zostaje numer w kolejce.
    }
}

async function loadLiveStats() {
    try {
        const stats = await getEmployeeStatistics(state.employee.id);
        setState({
            live: {
                confirmed: stats.done_visits ?? 0,
                avgServiceMinutes: Math.round(stats.average_visit_minutes ?? 0),
                workMinutes: stats.completed_duration_minutes ?? 0,
                // TODO(backend): statystyka nie zwraca czasu bezczynności.
                idleMinutes: null,
            },
        });
    } catch {
        setState({ live: null });
    }
}

// Dzisiejsza kolejka: aktywne wpisy usług pracownika + zakończone z historii dnia.
export async function refreshEmployeeQueue() {
    const employee = state.employee;
    if (!employee) return;

    const serviceIds = Object.keys(services);
    const [active, history] = await Promise.all([
        Promise.all(serviceIds.map(id => getServiceQueue(id).catch(() => []))).then(lists => lists.flat()),
        getQueueHistory(employee.institution_id, toDateKey()).catch(() => []),
    ]);

    const today = toDateKey();
    const byId = {};
    history
        .filter(item => serviceIds.includes(item.service_id))
        .forEach(item => { byId[item.id] = item; });
    active
        .filter(item => !item.queue_date || item.queue_date === today)
        // Wpis przypisany innemu pracownikowi nie trafia do tej kolejki.
        .filter(item => !item.employee_id || item.employee_id === employee.id)
        // Kolejka usługi nie zwraca części pól (np. client_note) — puste wartości nie nadpisują historii.
        .forEach(item => {
            const filled = Object.fromEntries(Object.entries(item).filter(([, value]) => value != null));
            byId[item.id] = { ...byId[item.id], ...filled };
        });

    rawEntries = Object.values(byId);

    // Wizyty już zakończone nie potrzebują zapisanego visit_id.
    const activeIds = new Set(rawEntries.filter(item => item.status === "in_service").map(item => item.id));
    if (Object.keys(visits).some(id => !activeIds.has(id))) {
        visits = Object.fromEntries(Object.entries(visits).filter(([id]) => activeIds.has(id)));
        saveVisits();
    }

    publishEntries();
    loadCurrentClient();
    loadLiveStats();
}

const scheduleRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => refreshEmployeeQueue().catch(() => {}), 300);
};

function connectSockets() {
    closeSockets.forEach(close => close());
    closeSockets = Object.keys(services).map(id =>
        openRealtimeSocket(`/ws/queue/${id}`, message => {
            if (message?.type === "queue_snapshot") scheduleRefresh();
        })
    );
}

export async function loadEmployeePanel(user, { force = false } = {}) {
    if (!user?.id) return;
    if (!force && state.userId === user.id && ["loading", "ready"].includes(state.status)) return;

    setState({ status: "loading", error: null, userId: user.id });

    try {
        await loadVisits();

        const record = await findEmployeeByUser(user.id);
        if (!record) {
            setState({ status: "not_employee" });
            return;
        }

        const [employee, serviceList, hours, holidays, details] = await Promise.all([
            getEmployee(record.id),
            getEmployeeServices(record.id),
            getEmployeeWorkingHours(record.id),
            getInstitutionHolidays(record.institution_id).catch(() => []),
            getEmployeeDetails(record.id).catch(() => null),
        ]);

        services = Object.fromEntries(serviceList.map(service => [service.id, service]));

        setState({
            employee: {
                ...employee,
                title: "",
                profile_image: user.profile_image ?? details?.employee?.profile_image ?? null,
                room: details?.employee?.room ?? null,
                working_hours: hours?.intervals ?? [],
                holidays: holidays.map(item => String(item.holiday_date)),
                services: serviceList,
            },
        });

        await refreshEmployeeQueue();
        connectSockets();
        setState({ status: "ready" });
    } catch (error) {
        setState({ status: "error", error: error.message });
    }
}

export function resetEmployeePanel() {
    closeSockets.forEach(close => close());
    closeSockets = [];
    rawEntries = [];
    services = {};
    setState({
        status: "idle", error: null, userId: null, employee: null,
        entries: [], current: null, stats: EMPTY_STATS, live: null, hourlyLoad: [],
    });
}

// =========================
// Akcje wizyty
// =========================

export async function startAppointment(entryId) {
    const visit = await startVisit(entryId, state.employee.id);
    visits[entryId] = { visit_id: visit.id, started_at: parseUtc(visit.actual_start)?.toISOString() ?? new Date().toISOString() };
    await saveVisits();
    await refreshEmployeeQueue();
}

const finish = async (entryId, action) => {
    const visitId = visits[entryId]?.visit_id;
    if (!visitId) {
        // Wizyta rozpoczęta na innym urządzeniu / przed wyczyszczeniem pamięci.
        throw new Error("VISIT_ID_MISSING");
    }

    await action(visitId, state.employee.id);
    delete visits[entryId];
    await saveVisits();
    await refreshEmployeeQueue();
};

export const endAppointment = entryId => finish(entryId, endVisit);
export const cancelAppointment = entryId => finish(entryId, cancelVisit);

export async function markClientMissed(entryId) {
    await markMissed(entryId, state.employee.id);
    await refreshEmployeeQueue();
}

// =========================
// Hook
// =========================

const subscribe = listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const getSnapshot = () => state;

// Ładuje panel przy pierwszym użyciu i zwraca bieżący stan.
export function useEmployeePanel(user) {
    const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

    useEffect(() => {
        if (user?.role === "employee" || user?.role === "admin") loadEmployeePanel(user);
    }, [user?.id]);

    return snapshot;
}
