import React, { useState } from "react";
import { View } from "react-native";
import { Bars } from "../../../web/src/components/charts";
import InstitutionMap from "../../../web/src/components/InstitutionMap";
import { PageHeader } from "../../../web/src/components/Shell";
import { Button, Card, Col, Columns, ConfirmDialog, H2, KeyValue, Person, Search, Stat, Stats, T, Table } from "../../../web/src/components/ui";
import { useLanguage } from "../../../web/src/context/LanguageContext";
import { useMessage } from "../../../web/src/context/MessageContext";
import { go } from "../../../web/src/router";
import { C } from "../../../web/src/theme";
import { delay, formatDate, formatTime, fullName, matches, minutes } from "../../../web/src/utils/format";
import { markClientMissed, startAppointment } from "../../../client/src/store/employeePanelStore";
import { isShiftActive } from "../../../client/src/utils/employee/shift";
import { AppointmentCard, EmptyState, StatusBadge, clientName } from "../parts";
import { UPCOMING } from "./HomeScreen";

// Wspólna obsługa akcji: blokada podwójnego kliknięcia i komunikat błędu.
export function useAction() {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const [busy, setBusy] = useState(false);
    const run = async (action, success) => {
        if (busy) return;
        setBusy(true);
        try {
            await action();
            if (success) showMessage(success);
        } catch (error) {
            showMessage(error.message || t.actionFailed, "error");
        } finally { setBusy(false); }
    };
    return [busy, run];
}

export default function QueueScreen({ panel }) {
    const { t } = useLanguage();
    const [search, setSearch] = useState("");
    const [busy, run] = useAction();
    const { employee, entries, current, stats } = panel;
    const shiftActive = isShiftActive(employee);
    // Następny jest pierwszy potwierdzony klient; wizytę można zacząć dopiero po zakończeniu bieżącej.
    const next = entries.find(row => row.raw_status === "confirmed") ?? entries.find(row => UPCOMING.includes(row.status)) ?? null;
    const canStart = shiftActive && !current && next?.raw_status === "confirmed";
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

    const rows = entries
        .filter(row => matches(clientName(row, t), search))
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
    const services = employee.services.map(row => row.name).join(", ");
    const start = () => run(async () => { await startAppointment(next.id); go("appointment"); });

    return (
        <>
            <PageHeader title={t.employeeQueueTitle} sub={shiftActive ? t.empQueueSub : t.empShiftEndedSub}/>
            <Columns>
                <Col width={420}>
                    {shiftActive ? <>
                        <H2>{t.currentAppointment}</H2>
                        {current ? (
                            <AppointmentCard row={current}><Button title={t.goToAppointment} onPress={() => go("appointment")}/></AppointmentCard>
                        ) : <EmptyState title={t.noCurrentAppointment} text={t.noCurrentAppointmentText}/>}
                        <H2>{t.nextClient}</H2>
                        {next ? (
                            <AppointmentCard row={next}>{canStart && <Button title={t.startAppointment} disabled={busy} onPress={start}/>}</AppointmentCard>
                        ) : <EmptyState title={t.queueEmpty} text={t.queueEmptyText}/>}
                    </> : <EmptyState title={t.shiftEnded} text={t.shiftEndedText} button={t.viewStatistic} onPress={() => go("statistic")}/>}
                </Col>
                <Col>
                    <Card>
                        <View style={{ gap: 4 }}>
                            <T role="heading" aria-level={2} size={20} weight="SemiBold">{t.empMyQueue}</T>
                            {!!services && <T size={13} color={C.muted}>{services}</T>}
                        </View>
                        <Stats>
                            {shiftActive ? <>
                                <Stat label={t.queueLoad} value={stats.queueLoad} bg={C.purple}/>
                                <Stat label={t.delayTime} value={delay(stats.delayMinutes, t)} bg={C.purple}/>
                            </> : <>
                                <Stat label={t.statTotal} value={stats.totalToday ?? 0} bg={C.purple}/>
                                <Stat label={t.maxDelayTime} value={delay(stats.maxDelayMinutes ?? 0, t)} bg={C.purple}/>
                            </>}
                        </Stats>
                        <View style={{ backgroundColor: C.purple, borderRadius: 16, padding: 20 }}>
                            <Bars textColor={C.white} rows={[
                                { key: "inService", label: t.inService, value: stats.inService, color: C.greenBar },
                                { key: "waiting", label: t.waitingLabel, value: stats.waiting, color: C.yellow },
                                { key: "confirmed", label: t.statusConfirmed, value: stats.confirmed, color: C.lavender },
                                { key: "missed", label: t.missedLabel, value: stats.missed, color: C.white },
                                { key: "cancelled", label: t.cancelledLabel, value: stats.cancelled, color: C.red },
                            ]}/>
                        </View>
                    </Card>
                    <Card title={t.webAllAppointments} right={<Search value={search} onChange={setSearch} placeholder={t.searchClientName} width={280}/>}>
                        <Table rows={rows} empty={search ? t.noClientsFound : t.empNoAppointments} onRowPress={row => go(`client/${row.id}`)} rowLabel={row => `${t.clientDetailsTitle}: ${clientName(row, t)}`}
                            columns={[
                                { label: t.appointmentClient, render: row => <Person person={row.client} name={clientName(row, t)} sub={row.service.name} size={36}/> },
                                { label: t.appointmentTime, width: 80, render: row => (row.start ? formatTime(row.start, t) : "—") },
                                { label: t.webDelay, width: 90, render: row => (UPCOMING.includes(row.status) ? delay(row.delay, t) : "—") },
                                { label: t.appointmentStatus, width: 150, render: row => <StatusBadge status={row.status}/> },
                            ]}/>
                    </Card>
                </Col>
            </Columns>
        </>
    );
}

// Szczegóły klienta z kolejki: nieobecność dotyczy tylko potwierdzonego zapisu.
export function ClientScreen({ panel, institution, id }) {
    const { t } = useLanguage();
    const [missing, setMissing] = useState(false);
    const [busy, run] = useAction();
    const row = panel.entries.find(item => item.id === id);
    if (!row) return <PageHeader title={t.clientNotFound} back={t.employeeQueueTitle} backPath="queue"/>;
    const markMissed = () => { setMissing(false); run(async () => { await markClientMissed(row.id); go("queue"); }, t.clientMarkedMissed); };
    return (
        <>
            <PageHeader title={t.appointmentDetailsTitle} back={`${t.employeeQueueTitle} / ${clientName(row, t)}`} backPath="queue">
                {row.raw_status === "confirmed" && <Button kind="danger" icon="user-x" title={t.markMissed} disabled={busy} onPress={() => setMissing(true)}/>}
                {row.raw_status === "in_service" && <Button title={t.goToAppointment} onPress={() => go("appointment")}/>}
            </PageHeader>
            <Details row={row} employee={panel.employee} institution={institution}/>
            {missing && <ConfirmDialog title={t.markMissed} text={t.markMissedQuestion} confirm={t.markMissed} onConfirm={markMissed} onClose={() => setMissing(false)}/>}
        </>
    );
}

// Usługa i klient po lewej, pracownik i miejsce po prawej (jak w panelu administratora).
export function Details({ row, employee, institution, top }) {
    const { t } = useLanguage();
    const client = row.client ?? {};
    return (
        <Columns>
            <Col>
                {top}
                <Card title={t.webService} right={<StatusBadge status={row.status}/>}>
                    <KeyValue label={t.formName}>{row.service.name}</KeyValue>
                    <KeyValue label={t.formDescription}>{row.service.description}</KeyValue>
                    <KeyValue label={t.durationLabel}>{minutes(row.service.standard_duration, t)}</KeyValue>
                    <KeyValue label={t.appointmentDate}>{row.start ? `${formatDate(row.start, t)}, ${formatTime(row.start, t)}` : "—"}</KeyValue>
                </Card>
                <Card title={t.appointmentClient}>
                    <Person person={client} name={clientName(row, t)} size={48}/>
                    {client.phone || client.email ? <>
                        <KeyValue label={t.phoneNumber}>{client.phone}</KeyValue>
                        <KeyValue label={t.email}>{client.email}</KeyValue>
                    </> : <T color={C.muted}>{t.clientDataHidden}</T>}
                    <KeyValue label={t.appointmentNote}>{row.note || t.noAppointmentNotes}</KeyValue>
                </Card>
            </Col>
            <Col width={360}>
                <Card title={t.appointmentEmployee}><Person person={employee} name={fullName(employee)} sub={employee.room ? `${t.adminRoom} ${employee.room}` : null} size={56}/></Card>
                {institution && <InstitutionPlace institution={institution}/>}
            </Col>
        </Columns>
    );
}

export function InstitutionPlace({ institution }) {
    const { t } = useLanguage();
    return (
        <Card title={t.institutionLocation}>
            <View style={{ gap: 4 }}><T size={15} weight="SemiBold">{institution.name}</T><T size={13} color={C.muted}>{institution.address}</T></View>
            <InstitutionMap institution={institution}/>
        </Card>
    );
}
