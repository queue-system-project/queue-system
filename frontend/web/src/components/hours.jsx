import React from "react";
import { View } from "react-native";
import { C } from "../theme";
import { useLanguage } from "../context/LanguageContext";
import { IconButton, Link, Row, T } from "./ui";

// Poniedziałek = 0, tak jak day_of_week w API. 1 stycznia 2024 to poniedziałek.
const dayNames = locale => Array.from({ length: 7 }, (_, index) => {
    const name = new Date(2024, 0, 1 + index).toLocaleDateString(locale, { weekday: "long" });
    return name[0].toUpperCase() + name.slice(1);
});

export function HoursList({ intervals, closedLabel }) {
    const { t } = useLanguage();
    return (
        <View style={{ gap: 12 }}>
            {dayNames(t.locale).map((name, day) => {
                const rows = intervals.filter(row => row.day_of_week === day);
                return (
                    <View key={day} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                        <T>{name}</T>
                        <T weight="SemiBold" color={rows.length ? C.black : C.muted} style={{ textAlign: "right" }}>
                            {rows.map(row => `${row.start_time.slice(0, 5)} – ${row.end_time.slice(0, 5)}`).join("\n") || closedLabel}
                        </T>
                    </View>
                );
            })}
        </View>
    );
}

// Kilka przedziałów w dniu jest dozwolone; dzień bez przedziału jest wolny.
export function HoursEditor({ value, onChange, closedLabel }) {
    const { t } = useLanguage();
    const update = (index, field, time) => onChange(value.map((row, i) => (i === index ? { ...row, [field]: time } : row)));
    return (
        <View style={{ gap: 14 }}>
            {dayNames(t.locale).map((name, day) => {
                const rows = value.map((row, index) => ({ ...row, index })).filter(row => row.day_of_week === day);
                return (
                    <View key={day} style={{ gap: 6 }}>
                        <Row style={{ justifyContent: "space-between" }}>
                            <T weight="Medium" color={C.dark}>{name}{!rows.length && <T color={C.muted}>{`  ·  ${closedLabel}`}</T>}</T>
                            <Link title={t.adminAddInterval} onPress={() => onChange([...value, { day_of_week: day, start_time: "10:00", end_time: "17:00" }])}/>
                        </Row>
                        {rows.map(row => (
                            <Row key={row.index} style={{ gap: 8 }}>
                                <input type="time" aria-label={`${name} ${t.adminIntervalFrom}`} value={row.start_time} onChange={event => update(row.index, "start_time", event.target.value)} style={timeStyle}/>
                                <input type="time" aria-label={`${name} ${t.adminIntervalTo}`} value={row.end_time} onChange={event => update(row.index, "end_time", event.target.value)} style={timeStyle}/>
                                <IconButton plain icon="x" label={`${t.adminRemoveInterval}: ${name}`} onPress={() => onChange(value.filter((_, i) => i !== row.index))}/>
                            </Row>
                        ))}
                    </View>
                );
            })}
        </View>
    );
}

const timeStyle = { height: 40, flex: 1, minWidth: 90, boxSizing: "border-box", border: `1px solid ${C.border}`, borderRadius: 20, padding: "0 14px", fontFamily: "Montserrat-Regular", fontSize: 14, background: C.white };
