import React from "react";
import { View } from "react-native";
import { Avatar, Badge, Button, Card, Icon, Row, T } from "../../web/src/components/ui";
import { useLanguage } from "../../web/src/context/LanguageContext";
import { C, STATUS } from "../../web/src/theme";
import { formatDate, formatTime, minutes } from "../../web/src/utils/format";

import { clientName } from "./names";

export { clientName };

export function StatusBadge({ status }) {
    const { t } = useLanguage();
    const item = STATUS[status];
    return <Badge label={item ? t[item.label] : status} color={item?.color}/>;
}

// Karta wizyty: usługa, termin, klient ze statusem; children to przyciski pod kartą.
export function AppointmentCard({ row, children }) {
    const { t } = useLanguage();
    const contact = row.client?.phone ?? row.client?.email;
    return (
        <View style={{ padding: 20, gap: 16, borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.white }}>
            <Row style={{ flexWrap: "wrap", justifyContent: "space-between" }}>
                <View style={{ gap: 4, flexShrink: 1 }}>
                    <T size={16} weight="SemiBold">{row.service.name}</T>
                    {row.service.standard_duration != null && <T size={13} color={C.muted}>{minutes(row.service.standard_duration, t)}</T>}
                </View>
                {!!row.start && (
                    <Row style={{ gap: 8 }}>
                        <Badge label={formatDate(row.start, t)}/>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, backgroundColor: C.lavender }}>
                            <Icon name="clock" size={13} color={C.purple}/><T size={12} weight="Medium" color={C.purple}>{formatTime(row.start, t)}</T>
                        </View>
                    </Row>
                )}
            </Row>
            <View style={{ height: 1, backgroundColor: C.border }}/>
            <Row style={{ justifyContent: "space-between" }}>
                <Row style={{ flexShrink: 1 }}>
                    <Avatar person={row.client} size={44}/>
                    <View style={{ gap: 3, flexShrink: 1 }}>
                        <T size={15} weight="Medium" numberOfLines={1}>{clientName(row, t)}</T>
                        {!!contact && <T size={12} color={C.muted} numberOfLines={1}>{contact}</T>}
                    </View>
                </Row>
                <StatusBadge status={row.status}/>
            </Row>
            {children}
        </View>
    );
}

export function EmptyState({ title, text, button, onPress, style }) {
    return (
        <Card style={[{ alignItems: "center", paddingVertical: 40, gap: 8 }, style]}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.tint, alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
                <Icon name="clock" size={22} color={C.purple}/>
            </View>
            <T size={16} weight="SemiBold" style={{ textAlign: "center" }}>{title}</T>
            {!!text && <T color={C.muted} style={{ textAlign: "center", lineHeight: 21 }}>{text}</T>}
            {button && <Button title={button} onPress={onPress} style={{ marginTop: 8, paddingHorizontal: 32 }}/>}
        </Card>
    );
}

const BAR_HEIGHT = 150;

// Słupki wizyt rozpoczętych w kolejnych godzinach (hour: "08:00"); bieżąca godzina na zielono.
// Pokazujemy godziny 8–17 poszerzone o godziny z wizytami i bieżącą.
export function HourBars({ data: all, label }) {
    const now = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
    const used = all.filter(row => row.value).map(row => parseInt(row.hour, 10));
    const from = Math.min(8, now, ...used), to = Math.max(17, now, ...used);
    const data = all.filter(row => parseInt(row.hour, 10) >= from && parseInt(row.hour, 10) <= to);
    const max = Math.max(...data.map(row => row.value), 1);
    const summary = data.filter(row => row.value).map(row => `${row.hour} – ${row.value}`).join(", ") || "0";
    return (
        <View role="img" aria-label={`${label}: ${summary}`} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            {data.map(row => {
                const current = parseInt(row.hour, 10) === now;
                const color = current ? C.greenBar : row.value ? C.purple : C.grey;
                return (
                    <View key={row.hour} style={{ flex: 1, minWidth: 0, alignItems: "center", gap: 6 }}>
                        <T size={12} weight="SemiBold" color={current ? C.greenText : C.purple}>{row.value || " "}</T>
                        <View style={{ width: "100%", height: Math.max(10, (row.value / max) * BAR_HEIGHT), borderTopLeftRadius: 10, borderTopRightRadius: 10, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: color }}/>
                        <T size={11} color={C.muted}>{row.hour}</T>
                    </View>
                );
            })}
        </View>
    );
}
