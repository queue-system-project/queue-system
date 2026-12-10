import { useEffect, useState } from "react";
import { authorizedRequest } from "../api/authorizedRequest";
import { toDateKey } from "../utils/employee/shift";

export const calendarKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const statsFromAnalytics = row => row ? { confirmed: row.completed,
    avgServiceMinutes: row.average_visit_minutes, workMinutes: row.work_minutes,
    idleMinutes: row.idle_minutes, working: row.work_minutes !== null || row.completed > 0 } : null;

// Maksymalnie cztery odczyty naraz; zmiana konta lub okresu odrzuca spóźnione odpowiedzi.
export function useEmployeeDailyStats(employeeId, dates, refreshKey) {
    const keys = [...new Set(dates.map(calendarKey))].filter(key => key <= toDateKey()).sort().join(",");
    const scope = `${employeeId}:${keys}:${refreshKey}`;
    const [result, setResult] = useState({ scope: null, data: {}, error: null, loading: true });
    useEffect(() => {
        let cancelled = false;
        if (!employeeId) return () => { cancelled = true; };
        const pending = keys ? keys.split(",") : [];
        const data = {};
        const work = async () => {
            while (pending.length && !cancelled) {
                const day = pending.shift();
                const response = await authorizedRequest(`/api/employees/${employeeId}/analytics?day=${day}`);
                data[day] = statsFromAnalytics(response.employees.find(row => row.employee_id === employeeId));
            }
        };
        Promise.all(Array.from({ length: 4 }, work)).then(() => {
            if (!cancelled) setResult({ scope, data, error: null, loading: false });
        }).catch(error => { if (!cancelled) { cancelled = true; setResult({ scope, data: {}, error: error.message, loading: false }); } });
        return () => { cancelled = true; };
    }, [employeeId, keys, scope]);
    return result.scope === scope ? result : { data: {}, error: null, loading: true };
}
