import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { getQueueLengthHistory } from "../../../client/src/api/employee/employeeApi";
import { getUser } from "../../../client/src/api/user/userApi";
import { Bars, LineChart } from "../components/charts";
import InstitutionMap from "../components/InstitutionMap";
import { PageHeader } from "../components/Shell";
import { Badge, Card, Col, Columns, KeyValue, Person, Row, Search, Stat, Stats, T, Table } from "../components/ui";
import { useLanguage } from "../context/LanguageContext";
import { go } from "../router";
import { C, STATUS } from "../theme";
import { toHourlyPoints } from "../../../client/src/utils/admin/queueLengthHistory";
import { delay, formatDate, formatTime, fullName, matches, minutes } from "../utils/format";

function StatusBadge({ status }) {
    const { t } = useLanguage();
    const item = STATUS[status];
    return <Badge label={item ? t[item.label] : status} color={item?.color}/>;
}

function QueueDetails({ panel, queue }) {
    const { t } = useLanguage();
    const [search, setSearch] = useState("");
    const [history, setHistory] = useState([]);
    const { service, stats, employees } = queue;
    const institutionId = panel.institution.id;
    // queue.queue w zależnościach: po zmianie z WebSocket wykres odświeża się razem z panelem.
    useEffect(() => {
        let active = true;
        getQueueLengthHistory(institutionId, service.id)
            .then(rows => { if (active) setHistory(rows); })
            .catch(() => { if (active) setHistory([]); });
        return () => { active = false; };
    }, [institutionId, service.id, queue.queue]);

    const hourly = toHourlyPoints(history);
    const statusPriority = {
        in_service: 0,
        confirmed: 1,
        waiting: 2,
        done: 3,
        completed: 3,
        cancelled: 4,
        missed: 5,
        skipped: 5,
    };

    const appointments = panel.appointments
        .filter(row =>
            row.queue_id === queue.id &&
            matches(fullName(row.client), search)
        )
        .sort((a, b) => {
            const priorityA = statusPriority[a.status] ?? 6;
            const priorityB = statusPriority[b.status] ?? 6;

            if (priorityA !== priorityB) {
                return priorityA - priorityB;
            }

            if (!a.start) return b.start ? 1 : 0;
            if (!b.start) return -1;

            const timeA = new Date(a.start).getTime();
            const timeB = new Date(b.start).getTime();

            return priorityA <= 2
                ? timeA - timeB
                : timeB - timeA;
        });
    return (
        <>
            <Card>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                    <View style={{ gap: 4 }}><T role="heading" aria-level={2} size={20} weight="SemiBold">{service.name}</T><T size={13} color={C.muted}>{minutes(service.standard_duration, t)}</T></View>
                    <Row style={{ flexWrap: "wrap", flexShrink: 1 }}>{employees.map(row => <Person key={row.id} person={row} name={fullName(row)} sub={row.room ? `${t.adminRoom} ${row.room}` : null}/>)}</Row>
                </View>
                <Stats>
                    <Stat label={t.queueLoad} value={queue.queue} bg={C.purple}/>
                    <Stat label={t.delayTime} value={delay(queue.delay, t)} bg={C.purple}/>
                    <Stat label={t.maxQueueLength} value={stats.maxQueueLength} bg={C.lavender}/>
                    <Stat label={t.remainingSpots} value={queue.spots} bg={C.lavender}/>
                </Stats>
                <View style={{ backgroundColor: C.purple, borderRadius: 16, padding: 20 }}>
                    <Bars textColor={C.white} rows={[
                        { key: "inService", label: t.inService, value: stats.inService, color: C.greenBar },
                        { key: "waiting", label: t.waitingLabel, value: stats.waiting, color: C.yellow },
                        { key: "confirmed", label: t.statusConfirmed, value: stats.confirmed, color: C.lavender },
                        { key: "missed", label: t.missedLabel, value: stats.missed, color: C.white },
                        { key: "skipped", label: t.statusSkipped, value: stats.skipped, color: C.border },
                        { key: "cancelled", label: t.cancelledLabel, value: stats.cancelled, color: C.red },
                    ]}/>
                </View>
            </Card>
            <Card title={t.webAllAppointments} right={<Search value={search} onChange={setSearch} placeholder={t.searchClientName} width={280}/>}>
                <Table rows={appointments} empty={t.adminNoAppointments} onRowPress={row => go(`appointment/${row.id}`)} rowLabel={row => `${t.appointmentDetailsTitle}: ${fullName(row.client)}`}
                    columns={[
                        { label: t.appointmentClient, render: row => <Person person={row.client} name={fullName(row.client)} size={36}/> },
                        { label: t.appointmentTime, width: 80, render: row => formatTime(row.start, t) },
                        { label: t.webWait, width: 90, render: row => (["waiting", "confirmed"].includes(row.status) ? minutes(row.estimated_wait_time, t) : "—") },
                        { label: t.appointmentStatus, width: 150, render: row => <StatusBadge status={row.status}/> },
                    ]}/>
            </Card>
            <Card title={t.queueLengthHistory}>
                {hourly.length ? <LineChart data={hourly} label={t.queueLengthHistory}/> : <T color={C.muted}>{t.queueLengthHistoryEmpty}</T>}
            </Card>
        </>
    );
}

function QueueItem({ row, active }) {
    const { t } = useLanguage();
    return (
        <Pressable role="link" aria-current={active} onPress={() => go(`queues/${row.id}`)}
            style={{ padding: 18, gap: 12, borderRadius: 20, borderWidth: 1, borderColor: active ? C.purple : C.border, backgroundColor: active ? C.tint : C.white }}>
            <Row style={{ justifyContent: "space-between" }}><T size={15} weight="SemiBold" style={{ flex: 1 }}>{row.service.name}</T><T size={12} color={C.muted}>{minutes(row.service.standard_duration, t)}</T></Row>
            <Row style={{ gap: 8, flexWrap: "wrap" }}>
                {row.spots != null && <Badge label={`${row.spots} ${t.webSpots}`}/>}
                <Badge label={`${row.queue} ${t.webInQueue}`} color={row.queue > 7 ? C.yellow : C.green}/>
                <Badge label={delay(row.delay, t)} color={row.delay > 0 ? C.red : C.green}/>
            </Row>
            {row.employees.slice(0, 2).map(person => <Person key={person.id} person={person} name={fullName(person)} size={32}/>)}
            {row.employees.length > 2 && <T size={12} color={C.muted}>+ {row.employees.length - 2}</T>}
        </Pressable>
    );
}

export default function QueuesScreen({ panel, id }) {
    const { t } = useLanguage();
    const [search, setSearch] = useState("");
    const selected = panel.queues.find(row => row.id === id) ?? panel.queues[0];
    return (
        <>
            <PageHeader title={t.navQueues} sub={t.webQueuesSub}/>
            {!selected ? <Card><T color={C.muted}>{t.adminNoQueues}</T></Card> : (
                <Columns>
                    <Col width={348}>
                        <View style={{ gap: 12 }}>
                            <Search value={search} onChange={setSearch} placeholder={t.searchForServices} width="100%"/>
                            {panel.queues.filter(row => matches(row.service.name, search)).map(row => <QueueItem key={row.id} row={row} active={row.id === selected.id}/>)}
                        </View>
                    </Col>
                    <Col><QueueDetails key={selected.id} panel={panel} queue={selected}/></Col>
                </Columns>
            )}
        </>
    );
}

export function AppointmentScreen({ panel, id }) {
    const { t } = useLanguage();
    const row = panel.appointments.find(item => item.id === id);
    const clientId = row?.client.id;
    const [contact, setContact] = useState(null);
    // Lista wizyt zawiera tylko imię i nazwisko; telefon i e-mail są w profilu klienta.
    useEffect(() => {
        if (!clientId) return undefined;
        let active = true;
        getUser(clientId).then(user => { if (active) setContact(user); }).catch(error => console.warn("Profil klienta niedostępny", error.message));
        return () => { active = false; };
    }, [clientId]);
    if (!row) return <PageHeader title={t.webNotFound} back={t.navQueues} backPath="queues"/>;
    const employee = panel.employees.find(item => item.id === row.employee_id);
    const client = contact ?? row.client;
    const { institution } = panel;
    return (
        <>
            <PageHeader title={t.appointmentDetailsTitle} back={`${t.navQueues} / ${row.service.name}`} backPath={`queues/${row.queue_id}`}/>
            <Columns>
                <Col>
                    <Card title={t.webService} right={<StatusBadge status={row.status}/>}>
                        <KeyValue label={t.formName}>{row.service.name}</KeyValue>
                        <KeyValue label={t.formDescription}>{row.service.description}</KeyValue>
                        <KeyValue label={t.durationLabel}>{minutes(row.service.standard_duration, t)}</KeyValue>
                        <KeyValue label={t.appointmentDate}>{row.start ? `${formatDate(row.start, t)}, ${formatTime(row.start, t)}` : "—"}</KeyValue>
                    </Card>
                    <Card title={t.appointmentClient}>
                        <Person person={client} name={fullName(client)} size={48}/>
                        <KeyValue label={t.phoneNumber}>{contact?.phone}</KeyValue>
                        <KeyValue label={t.email}>{contact?.email}</KeyValue>
                        <KeyValue label={t.appointmentNote}>{row.note}</KeyValue>
                    </Card>
                </Col>
                <Col width={360}>
                    {employee && <Card title={t.appointmentEmployee}><Person person={employee} name={fullName(employee)} sub={employee.room ? `${t.adminRoom} ${employee.room}` : null} size={56}/></Card>}
                    <Card title={t.institutionLocation}>
                        <View style={{ gap: 4 }}><T size={15} weight="SemiBold">{institution.name}</T><T size={13} color={C.muted}>{institution.address}</T></View>
                        <InstitutionMap institution={institution}/>
                    </Card>
                </Col>
            </Columns>
        </>
    );
}
