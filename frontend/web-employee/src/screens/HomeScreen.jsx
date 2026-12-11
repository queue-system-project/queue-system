import React from "react";
import { View } from "react-native";
import { PageHeader } from "../../../web/src/components/Shell";
import { Button, Card, Col, Columns, Link, Stat, Stats, T } from "../../../web/src/components/ui";
import { useLanguage } from "../../../web/src/context/LanguageContext";
import { go } from "../../../web/src/router";
import { C } from "../../../web/src/theme";
import { minutes } from "../../../web/src/utils/format";
import { formatDuration } from "../../../client/src/utils/admin/statsUtils";
import { isShiftActive } from "../../../client/src/utils/employee/shift";
import { AppointmentCard, EmptyState, HourBars } from "../parts";

export const UPCOMING = ["waiting", "confirmed"];

export function LiveStats({ live }) {
    const { t } = useLanguage();
    return (
        <Stats>
            <Stat label={t.statCompleted} value={live?.confirmed} color={C.greenText}/>
            <Stat label={t.statAvgTimeService} value={minutes(live?.avgServiceMinutes, t)}/>
            <Stat label={t.statWorkTime} value={formatDuration(live?.workMinutes)}/>
            <Stat label={t.statIdleTime} value={formatDuration(live?.idleMinutes)} color={C.purple}/>
        </Stats>
    );
}

export default function HomeScreen({ panel }) {
    const { t } = useLanguage();
    const { employee, current, entries, hourlyLoad, live } = panel;
    const shiftActive = isShiftActive(employee);
    const next = entries.filter(row => UPCOMING.includes(row.status)).slice(0, 2);
    return (
        <>
            <PageHeader title={t.homeTitle} sub={t.webHomeSub}/>
            {!shiftActive && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 20, padding: 28, borderRadius: 20, backgroundColor: C.purple }}>
                    <View style={{ flex: 1, minWidth: 260, gap: 6 }}>
                        <T size={20} weight="SemiBold" color={C.white}>{t.dailyStatisticAddedTitle}</T>
                        <T color={C.white}>{t.dailyStatisticAddedText}</T>
                    </View>
                    <Button kind="secondary" title={t.viewStatistic} onPress={() => go("statistic")}/>
                </View>
            )}
            <Card title={t.liveStatistic} right={<Button kind="secondary" title={t.allStatistic} onPress={() => go("statistic")}/>}>
                <LiveStats live={live}/>
            </Card>
            <Columns>
                <Col width={540}>
                    <Card title={t.currentAppointment} style={{ flexGrow: 1 }}>
                        {current ? (
                            <AppointmentCard row={current}>
                                <View style={{ flexDirection: "row", gap: 12 }}>
                                    <Button title={t.goToAppointment} onPress={() => go("appointment")} style={{ flex: 1 }}/>
                                    <Button kind="secondary" title={t.clientDetailsTitle} onPress={() => go(`client/${current.id}`)} style={{ flex: 1 }}/>
                                </View>
                            </AppointmentCard>
                        ) : (
                            <EmptyState style={{ borderWidth: 0 }} title={shiftActive ? t.noCurrentAppointment : t.shiftEnded}
                                text={shiftActive ? t.noCurrentAppointmentText : t.shiftEndedHomeText}/>
                        )}
                    </Card>
                </Col>
                <Col>
                    <Card title={t.visitsByHour}>
                        {hourlyLoad.length ? <HourBars data={hourlyLoad} label={t.visitsByHour}/> : <T color={C.muted}>{t.noQueueLoadToday}</T>}
                    </Card>
                </Col>
            </Columns>
            {shiftActive && (
                <Card title={t.empUpNext} right={<Link title={t.empViewQueue} onPress={() => go("queue")}/>}>
                    {next.length ? (
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
                            {next.map(row => <View key={row.id} style={{ flexGrow: 1, flexBasis: 360 }}><AppointmentCard row={row}/></View>)}
                        </View>
                    ) : <T color={C.muted}>{t.queueEmptyText}</T>}
                </Card>
            )}
        </>
    );
}
