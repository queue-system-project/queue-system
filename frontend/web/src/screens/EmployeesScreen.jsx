import React, { useState } from "react";
import { View } from "react-native";
import * as api from "../../../client/src/api/admin/adminApi";
import { Bars } from "../components/charts";
import { HoursEditor, HoursList } from "../components/hours";
import { PageHeader } from "../components/Shell";
import { Avatar, Badge, Button, Card, Chip, Col, Columns, ConfirmDialog, Dialog, ErrorText, Field, FieldRow, H2, Icon, IconButton, Person, Row, Search, Stat, Stats, T, Table, Toggle } from "../components/ui";
import { useLanguage } from "../context/LanguageContext";
import { useMessage } from "../context/MessageContext";
import { useAdminMutation } from "../hooks/useAdminMutation";
import { calendarKey, useEmployeeDailyStats } from "../../../client/src/hooks/useEmployeeDailyStats";
import { go } from "../router";
import { C, EMPLOYEE_STATUS } from "../theme";
import { addDays, aggregateStats, daysBetween, formatDuration, startOfWeek } from "../../../client/src/utils/admin/statsUtils";
import { normalizeIntervals, validateIntervals } from "../../../client/src/utils/adminSchedule";
import { toDateKey } from "../../../client/src/utils/employee/shift";
import { fullName, isValidEmail, matches, minutes } from "../utils/format";

const PAGE = 8;
const DEFAULT_HOURS = [0, 1, 2, 3, 4].map(day_of_week => ({ day_of_week, start_time: "10:00", end_time: "17:00" }));

function EmployeeStatus({ status }) {
    const { t } = useLanguage();
    return <Badge label={t[EMPLOYEE_STATUS[status].label]} color={EMPLOYEE_STATUS[status].color}/>;
}

function NotFound() {
    const { t } = useLanguage();
    return <PageHeader title={t.webNotFound} back={t.navEmployees} backPath="employees"/>;
}

function ServicePicker({ panel, value, onChange }) {
    const { t } = useLanguage();
    return (
        <View style={{ gap: 8 }}>
            <T weight="Medium" color={C.dark}>{t.employeeServices}</T>
            <Row style={{ flexWrap: "wrap", gap: 8 }}>
                {panel.services.map(row => {
                    const on = value.includes(row.id);
                    return <Chip key={row.id} label={row.name} checked={on} onPress={() => onChange(on ? value.filter(id => id !== row.id) : [...value, row.id])}/>;
                })}
            </Row>
        </View>
    );
}

function Schedule({ inherit, setInherit, intervals, setIntervals }) {
    const { t } = useLanguage();
    return <>
        <Toggle label={t.employeeInheritHours} value={inherit} onChange={setInherit}/>
        {!inherit && <HoursEditor value={intervals} onChange={setIntervals} closedLabel={t.dayOff}/>}
    </>;
}

// Pusty własny grafik oznacza w API dziedziczenie, więc trzeba je wybrać jawnie.
const scheduleError = (inherit, intervals, t) => {
    if (inherit) return null;
    if (!intervals.length) return t.employeeNoHours;
    try { validateIntervals(intervals, t); return null; } catch (error) { return error.message; }
};

// Pracownikiem zostaje istniejące konto wyszukane po e-mailu.
function NewEmployeeDialog({ panel, onClose }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();
    const [email, setEmail] = useState("");
    const [account, setAccount] = useState(null);
    const [error, setError] = useState(null);
    const [room, setRoom] = useState("");
    const [services, setServices] = useState([]);
    const [inherit, setInherit] = useState(true);
    const [intervals, setIntervals] = useState(DEFAULT_HOURS);

    const find = async () => {
        setAccount(null);
        setError(null);
        if (!isValidEmail(email.trim())) return setError(t.invalidEmailAddress);
        try {
            const found = await api.findUserByEmail(panel.institution.id, email.trim());
            return found.already_employee ? setError(t.employeeAlreadyAssigned) : setAccount(found);
        } catch (e) { return setError(e.message === "User not found" ? t.employeeLookupNotFound : e.message); }
    };
    const save = () => {
        const invalid = scheduleError(inherit, intervals, t);
        if (invalid) return setError(invalid);
        return mutate(async () => {
            const created = await api.createEmployee(panel.institution.id, { user_id: account.id, room: room.trim() || null, service_ids: services });
            // Konto jest już przypisane; błąd grafiku nie może zachęcać do ponownego tworzenia.
            onClose();
            if (!inherit) await api.saveEmployeeHours(created.id, intervals);
            showMessage(t.createEmployeeSaved);
        });
    };
    return (
        <Dialog title={t.webNewEmployee} onClose={onClose} width={620}>
            <T color={C.muted} style={{ lineHeight: 21 }}>{t.employeeLookupHint}</T>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-end" }}>
                <Field style={{ flex: 1 }} label={t.employeeLookupEmail} icon="mail" value={email} autoCapitalize="none" onChangeText={value => { setEmail(value); setAccount(null); setError(null); }} onSubmitEditing={find}/>
                <Button kind="secondary" icon="search" title={t.employeeLookupButton} onPress={find}/>
            </View>
            <ErrorText>{error}</ErrorText>
            {account && <>
                <View style={{ padding: 16, borderRadius: 16, backgroundColor: C.tint }}><Person person={account} name={fullName(account)} sub={account.email}/></View>
                <Field label={t.adminRoom} value={room} onChangeText={setRoom}/>
                <ServicePicker panel={panel} value={services} onChange={setServices}/>
                <H2>{t.workingHoursTitle}</H2>
                <Schedule {...{ inherit, setInherit, intervals, setIntervals }}/>
            </>}
            <Row style={{ justifyContent: "flex-end" }}><Button kind="secondary" title={t.cancel} onPress={onClose}/><Button title={t.adminCreate} disabled={!account} onPress={save}/></Row>
        </Dialog>
    );
}

export default function EmployeesScreen({ panel, creating }) {
    const { t } = useLanguage();
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("all");
    const [page, setPage] = useState(0);
    const rows = panel.employees.filter(row => (filter === "all" || row.status === filter) && matches(fullName(row), search));
    const last = Math.max(0, Math.ceil(rows.length / PAGE) - 1);
    const current = Math.min(page, last);
    const services = row => panel.services.filter(item => row.service_ids.includes(item.id)).map(item => item.name).join(", ") || "—";
    const filters = [["all", t.filterAll, C.grey], ...Object.entries(EMPLOYEE_STATUS).map(([key, item]) => [key, t[item.label], item.color])];
    return (
        <>
            <PageHeader title={t.navEmployees} sub={`${rows.length} ${t.adminResults}`}><Button icon="plus" title={t.adminCreate} onPress={() => go("employees/new")}/></PageHeader>
            <Card>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
                    <Search value={search} onChange={value => { setSearch(value); setPage(0); }} placeholder={t.searchForEmployees} width={320}/>
                    <Row style={{ gap: 8, flexWrap: "wrap" }}>
                        {filters.map(([key, label, color]) => <Chip key={key} label={label} color={color} checked={filter === key} onPress={() => { setFilter(key); setPage(0); }}/>)}
                    </Row>
                </View>
                <Table rows={rows.slice(current * PAGE, (current + 1) * PAGE)} empty={t.adminNoEmployees} onRowPress={row => go(`employee/${row.id}`)} rowLabel={row => `${t.employeeDetailsTitle}: ${fullName(row)}`}
                    columns={[
                        { label: t.webEmployee, render: row => <Person person={row} name={fullName(row)}/> },
                        { label: t.employeeServices, width: 220, render: row => <T color={C.dark} numberOfLines={2}>{services(row)}</T> },
                        { label: t.adminRoom, width: 90, render: row => row.room || "—" },
                        { label: t.webClientsToday, width: 110, render: row => String(row.metrics?.active_queue ?? 0) },
                        { label: t.appointmentStatus, width: 110, render: row => <EmployeeStatus status={row.status}/> },
                    ]}/>
                {last > 0 && (
                    <Row style={{ justifyContent: "flex-end" }}>
                        <T size={13} color={C.muted}>{current * PAGE + 1}–{Math.min((current + 1) * PAGE, rows.length)} / {rows.length}</T>
                        <IconButton icon="chevron-left" label={t.webPrevious} disabled={current === 0} onPress={() => setPage(current - 1)}/>
                        <IconButton icon="chevron-right" label={t.webNext} disabled={current === last} onPress={() => setPage(current + 1)}/>
                    </Row>
                )}
            </Card>
            {creating && <NewEmployeeDialog panel={panel} onClose={() => go("employees")}/>}
        </>
    );
}

export function EmployeeScreen({ panel, id }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();
    const [deleting, setDeleting] = useState(false);
    const employee = panel.employees.find(row => row.id === id);
    if (!employee) return <NotFound/>;
    const services = panel.services.filter(row => employee.service_ids.includes(row.id));
    const remove = () => {
        setDeleting(false);
        mutate(async () => {
            await api.deleteEmployee(id);
            showMessage(t.employeeDeleted);
            go("employees");
        });
    };
    return (
        <>
            <PageHeader title={t.employeeDetailsTitle} back={t.navEmployees} backPath="employees">
                <Button kind="danger" icon="trash-2" title={t.webDeleteEmployee} onPress={() => setDeleting(true)}/>
                <Button kind="secondary" icon="edit-2" title={t.webEdit} onPress={() => go(`employee/${id}/edit`)}/>
                <Button title={t.viewStatistic} onPress={() => go(`employee/${id}/statistic`)}/>
            </PageHeader>
            <Columns>
                <Col width={340}>
                    <Card style={{ alignItems: "center" }}>
                        <Avatar person={employee} size={140}/>
                        <View style={{ alignItems: "center" }}><EmployeeStatus status={employee.status}/></View>
                        <T size={22} weight="SemiBold" style={{ textAlign: "center" }}>{fullName(employee)}</T>
                        {!!employee.room && <Row style={{ gap: 8 }}><Icon name="map-pin" size={16} color={C.purple}/><T>{t.adminRoom} {employee.room}</T></Row>}
                    </Card>
                </Col>
                <Col>
                    <Card title={t.employeeServices}>
                        {!services.length && <T color={C.muted}>{t.webNoServices}</T>}
                        {services.map(row => (
                            <View key={row.id} style={{ padding: 16, gap: 6, borderRadius: 16, borderWidth: 1, borderColor: C.border }}>
                                <Row style={{ justifyContent: "space-between" }}><T size={15} weight="SemiBold">{row.name}</T><T size={13} color={C.muted}>{minutes(row.standard_duration, t)}</T></Row>
                                {!!row.description && <T color={C.dark} style={{ lineHeight: 21 }}>{row.description}</T>}
                            </View>
                        ))}
                    </Card>
                    <Card title={t.workingHoursTitle} right={employee.inherits_institution && <Badge label={t.webInherits} color={C.lavender}/>}>
                        <HoursList intervals={employee.inherits_institution ? panel.institution.working_hours : employee.working_hours} closedLabel={t.dayOff}/>
                    </Card>
                </Col>
            </Columns>
            {deleting && <ConfirmDialog title={t.webDeleteEmployee} text={`${fullName(employee)} ${t.webDeleteEmployeeText}`} confirm={t.webDeleteEmployee} onConfirm={remove} onClose={() => setDeleting(false)}/>}
        </>
    );
}

export function EditEmployeeScreen({ panel, id }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();
    const employee = panel.employees.find(row => row.id === id);
    const [room, setRoom] = useState(employee?.room ?? "");
    const [services, setServices] = useState(employee?.service_ids ?? []);
    const [inherit, setInherit] = useState(Boolean(employee?.inherits_institution));
    const [intervals, setIntervals] = useState(() => normalizeIntervals(employee?.working_hours ?? []));
    if (!employee) return <NotFound/>;
    const back = `employee/${id}`;
    const save = () => {
        const invalid = scheduleError(inherit, intervals, t);
        if (invalid) return showMessage(invalid, "error");
        return mutate(async () => {
            await api.saveEmployeeHours(id, inherit ? [] : intervals);
            try { await api.saveEmployee(id, { employee_status: employee.employee_status, room: room.trim() || null, service_ids: services }); }
            catch (error) { throw new Error(`${t.employeeAssignmentNotSaved}${error.message}`); }
            showMessage(t.editEmployeeSaved);
            go(back);
        });
    };
    return (
        <>
            <PageHeader title={t.editEmployeeTitle} back={`${t.navEmployees} / ${fullName(employee)}`} backPath={back}>
                <Button kind="secondary" title={t.cancel} onPress={() => go(back)}/><Button icon="check" title={t.adminSave} onPress={save}/>
            </PageHeader>
            <Columns>
                <Col>
                    <Card title={t.webPersonalData}>
                        <Avatar person={employee} size={88}/>
                        <FieldRow><Field label={t.firstName} value={employee.first_name ?? ""} readOnly/><Field label={t.lastName} value={employee.last_name ?? ""} readOnly/></FieldRow>
                        <Field label={t.adminRoom} value={room} onChangeText={setRoom}/>
                        <T size={13} color={C.muted} style={{ lineHeight: 19 }}>{t.employeeAccountNote}</T>
                        <ServicePicker panel={panel} value={services} onChange={setServices}/>
                    </Card>
                </Col>
                <Col width={440}><Card title={t.workingHoursTitle}><Schedule {...{ inherit, setInherit, intervals, setIntervals }}/></Card></Col>
            </Columns>
        </>
    );
}

function StatGrid({ stats, idleLabel, idle }) {
    const { t } = useLanguage();
    return (
        <Stats>
            <Stat label={t.statCompleted} value={stats?.confirmed} color={C.greenText}/>
            <Stat label={t.statAvgTimeService} value={minutes(stats?.avgServiceMinutes, t)}/>
            <Stat label={t.statWorkTime} value={formatDuration(stats?.workMinutes)}/>
            <Stat label={idleLabel} value={formatDuration(idle)} color={C.purple}/>
        </Stats>
    );
}

export function StatisticScreen({ panel, id }) {
    const { t } = useLanguage();
    const employee = panel.employees.find(row => row.id === id);
    if (!employee) return <NotFound/>;
    return (
        <>
            <PageHeader title={t.statisticTitle} back={`${t.navEmployees} / ${fullName(employee)}`} backPath={`employee/${id}`}><Person person={employee} name={fullName(employee)} size={44}/></PageHeader>
            <StatisticCards employeeId={id} refreshKey={panel.appointments.length}/>
        </>
    );
}

// Karty statystyk pracownika (dziś, tydzień, miesiąc); używa ich też panel pracownika.
export function StatisticCards({ employeeId, refreshKey }) {
    const { t } = useLanguage();
    const [week, setWeek] = useState(0);
    const [month, setMonth] = useState(0);
    const [chosen, setChosen] = useState(null);
    // Dzień instytucji (Warszawa), niezależnie od strefy komputera.
    const [y, m, d] = toDateKey().split("-").map(Number);
    const today = new Date(y, m - 1, d);
    const weekStart = addDays(startOfWeek(today), week * 7);
    const weekDays = daysBetween(weekStart, addDays(weekStart, 7));
    const monthStart = new Date(y, m - 1 + month, 1);
    const monthDays = daysBetween(monthStart, new Date(y, m + month, 1));
    const { data, error, loading } = useEmployeeDailyStats(employeeId, [today, ...weekDays, ...monthDays], refreshKey);

    const of = date => data[calendarKey(date)] ?? null;
    const weekStats = aggregateStats(weekDays.map(of));
    const monthStats = aggregateStats(monthDays.map(of));
    const format = (date, options) => date.toLocaleDateString(t.locale, options);
    const short = { day: "numeric", month: "short", year: "numeric" };
    const dayKey = weekDays.map(calendarKey).find(key => key === (chosen ?? calendarKey(today))) ?? calendarKey(weekDays[0]);
    const dayStats = data[dayKey] ?? null;
    const period = (label, offset, setOffset) => (
        <Row style={{ gap: 8 }}>
            <View style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 18, borderRadius: 22, backgroundColor: C.purple }}><T size={13} weight="Medium" color={C.white}>{label}</T></View>
            <IconButton icon="chevron-left" label={t.webPrevious} onPress={() => setOffset(offset - 1)}/>
            <IconButton icon="chevron-right" label={t.webNext} disabled={offset >= 0} onPress={() => setOffset(offset + 1)}/>
        </Row>
    );
    // Wiersze mają różne jednostki, więc każdy ma własną pełną skalę (30 wizyt, 60 min, 10 h).
    const bar = (key, label, value, text, full, color) => ({ key, label, value: Math.min((value ?? 0) / full, 1), text, color });
    const bars = [
        bar("confirmed", t.statCompleted, dayStats?.confirmed, dayStats?.confirmed ?? "—", 30, C.greenBar),
        bar("avg", t.statAvgTimeService, dayStats?.avgServiceMinutes, minutes(dayStats?.avgServiceMinutes, t), 60, C.yellow),
        bar("work", t.statWorkTime, dayStats?.workMinutes, formatDuration(dayStats?.workMinutes), 600, C.purple),
        bar("idle", t.statIdleTime, dayStats?.idleMinutes, formatDuration(dayStats?.idleMinutes), 600, C.lavender),
    ];
    return (
        <>
            <ErrorText>{error}</ErrorText>
            <View style={{ gap: 24, opacity: loading ? 0.5 : 1 }} aria-busy={loading}>
                <Card title={t.liveStatistic}><StatGrid stats={of(today)} idleLabel={t.statIdleTime} idle={of(today)?.idleMinutes}/></Card>
                <Card title={t.statWeek} right={period(`${format(weekDays[0], short)} – ${format(weekDays[6], short)}`, week, setWeek)}>
                    <StatGrid stats={weekStats} idleLabel={t.statAvgIdleTime} idle={weekStats?.avgIdleMinutes}/>
                    <Row style={{ gap: 8, flexWrap: "wrap" }}>
                        {weekDays.map(item => {
                            const key = calendarKey(item);
                            return <Chip key={key} label={format(item, { weekday: "short", day: "numeric" })} checked={key === dayKey} onPress={() => setChosen(key)}/>;
                        })}
                    </Row>
                    <Bars labelWidth={150} max={1} rows={bars}/>
                </Card>
                <Card title={t.statMonth} right={period(format(monthStart, { month: "long", year: "numeric" }), month, setMonth)}>
                    <StatGrid stats={monthStats} idleLabel={t.statAvgIdleTime} idle={monthStats?.avgIdleMinutes}/>
                </Card>
            </View>
        </>
    );
}
