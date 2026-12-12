import React from "react";
import { View } from "react-native";
import { Bars, LineChart } from "../components/charts";
import { PageHeader } from "../components/Shell";
import { Card, Col, Columns, Stat, Stats, T } from "../components/ui";
import { useLanguage } from "../context/LanguageContext";
import { C } from "../theme";
import { delay, minutes } from "../utils/format";

const group = { flexGrow: 1, flexBasis: 280 };

export default function HomeScreen({ panel }) {
    const { t } = useLanguage();
    const { clients, employees, appointments, services, appointmentsOverTime, employeeLoad } = panel.dashboard;
    const load = employeeLoad.slice(0, 10);
    const note = text => <T size={13} weight="Medium" color={C.muted}>{text}</T>;
    return (
        <>
            <PageHeader title={t.homeTitle} sub={t.webHomeSub}/>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20 }}>
                <Card title={t.adminClients} style={group}><Stats><Stat label={t.statTotal} value={clients.total}/><Stat label={t.statWaiting} value={clients.waiting}/></Stats></Card>
                <Card title={t.webEmployees} style={group}><Stats><Stat label={t.statTotal} value={employees.total}/><Stat label={t.statActive} value={employees.active} color={C.greenText}/><Stat label={t.statIdle} value={employees.idle} color={C.purple}/></Stats></Card>
                <Card title={t.adminServices} style={group}><Stats><Stat label={t.statTotal} value={services.total}/><Stat label={t.webAvgTime} value={minutes(services.avgServiceMinutes, t)}/></Stats></Card>
            </View>
            <Card title={t.adminAppointments}>
                <Stats>
                    <Stat label={t.statCompleted} value={appointments.completed}/>
                    <Stat label={t.statInProgress} value={appointments.inProgress} color={C.greenText}/>
                    <Stat label={t.statMissed} value={appointments.missed} color={C.muted}/>
                    <Stat label={t.statCancelled} value={appointments.cancelled} color={C.danger}/>
                    <Stat label={t.statAvgDelay} value={`${Math.max(0, appointments.avgDelayMinutes ?? 0)} min`}/>
                </Stats>
            </Card>
            <Columns>
                <Col><Card title={t.visitsByHour} right={note(t.allServices)}><LineChart data={appointmentsOverTime} label={t.visitsByHour}/></Card></Col>
                <Col width="40%">
                    <Card title={t.employeeLoadRanking} right={note(t.top10)} style={{ minHeight: 339 }}>
                        {load.length ? <Bars rows={load.map((row, i) => ({ key: row.id, label: row.name.trim() || "—", value: row.value, color: i < 2 ? C.load : C.purple }))}/> : <T color={C.muted}>{t.webNoData}</T>}
                    </Card>
                </Col>
            </Columns>
        </>
    );
}
