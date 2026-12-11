import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { PageHeader } from "../../../web/src/components/Shell";
import { Button, ConfirmDialog, Row, T } from "../../../web/src/components/ui";
import { useLanguage } from "../../../web/src/context/LanguageContext";
import { go } from "../../../web/src/router";
import { C } from "../../../web/src/theme";
import { formatTime } from "../../../web/src/utils/format";
import { cancelAppointment, endAppointment } from "../../../client/src/store/employeePanelStore";
import { isShiftActive } from "../../../client/src/utils/employee/shift";
import { EmptyState } from "../parts";
import { Details, useAction } from "./QueueScreen";

const pad = value => String(value).padStart(2, "0");

// Sekundy od rozpoczęcia wizyty, odświeżane co sekundę.
function useElapsed(startedAt) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!startedAt) return undefined;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [startedAt]);
    // API podaje czas UTC bez strefy, tak jak w utils/format.
    const start = startedAt ? new Date(/Z$|[+-]\d\d:\d\d$/.test(startedAt) ? startedAt : `${startedAt}Z`).getTime() : null;
    return start ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
}

function Timer({ row }) {
    const { t } = useLanguage();
    const seconds = useElapsed(row.started_at);
    const planned = (row.service.standard_duration ?? 0) * 60;
    const share = planned ? Math.min(seconds / planned, 1) : 0;
    return (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 16, padding: 24, borderRadius: 20, backgroundColor: C.purple }}>
            <View style={{ gap: 4, flex: 1, minWidth: 180 }}>
                <T color={C.white}>{t.timerAppointment}</T>
                <T role="timer" size={40} weight="SemiBold" color={C.white}>{pad(Math.floor(seconds / 60))} : {pad(seconds % 60)}</T>
            </View>
            {!!row.started_at && (
                <View style={{ gap: 8, alignItems: "flex-end", minWidth: 240, flex: 1 }}>
                    <T size={13} weight="Medium" color={C.white}>{t.empStartedAt} {formatTime(row.started_at, t)}{planned ? ` · ${row.service.standard_duration} ${t.min} ${t.empPlanned}` : ""}</T>
                    {/* Pasek robi się żółty, gdy wizyta trwa dłużej niż planowano. */}
                    {!!planned && <View style={{ width: "100%", maxWidth: 300, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.3)" }}>
                        <View style={{ width: `${share * 100}%`, height: 8, borderRadius: 4, backgroundColor: seconds > planned ? C.yellow : C.greenBar }}/>
                    </View>}
                </View>
            )}
        </View>
    );
}

export default function AppointmentScreen({ panel, institution }) {
    const { t } = useLanguage();
    const [cancelling, setCancelling] = useState(false);
    const [busy, run] = useAction();
    const { employee, current } = panel;
    const shiftActive = isShiftActive(employee);
    // Brak visit_id oznacza wizytę z innego urządzenia; magazyn zgłasza wtedy ten błąd po angielsku.
    const act = (action, success) => run(async () => {
        try { await action(current.id); }
        catch (error) { throw new Error(error.message === "Active visit is no longer available" ? t.visitIdMissing : error.message); }
    }, success);

    if (!current) return (
        <>
            <PageHeader title={t.employeeAppointmentTitle} sub={shiftActive ? t.empNoAppointmentSub : t.empShiftEndedSub}/>
            {shiftActive
                ? <EmptyState style={{ paddingVertical: 120 }} title={t.noCurrentAppointment} text={t.noCurrentAppointmentText} button={t.empGoToQueue} onPress={() => go("queue")}/>
                : <EmptyState style={{ paddingVertical: 120 }} title={t.shiftEnded} text={t.shiftEndedText} button={t.viewStatistic} onPress={() => go("statistic")}/>}
        </>
    );
    return (
        <>
            <PageHeader title={t.employeeAppointmentTitle} sub={t.empAppointmentSub}>
                <Row style={{ gap: 12 }}>
                    <Button kind="danger" icon="x" title={t.cancelAppointment} disabled={busy} onPress={() => setCancelling(true)}/>
                    <Button title={t.endAppointment} disabled={busy} onPress={() => act(endAppointment, t.appointmentEnded)}/>
                </Row>
            </PageHeader>
            <Details row={current} employee={employee} institution={institution} top={<Timer row={current}/>}/>
            {cancelling && <ConfirmDialog title={t.cancelAppointment} text={t.modalTitleAppointment} confirm={t.cancelAppointment}
                onConfirm={() => { setCancelling(false); act(cancelAppointment, t.appointmentCancelled); }} onClose={() => setCancelling(false)}/>}
        </>
    );
}
