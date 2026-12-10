// Statystyki okresowe pochodzą z rzeczywistych wizyt; brak danych nie oznacza zera.
import React, { useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import EmployeeAvatar, { getEmployeeName } from "../../components/admin/EmployeeAvatar";

import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { toDateKey } from "../../utils/employee/shift";
import { useIsFocused } from "@react-navigation/native";
import { useEmployeeDailyStats, calendarKey } from "../../hooks/useEmployeeDailyStats";
import {
    addDays,
    aggregateStats,
    daysBetween,
    formatDuration,
    startOfWeek,
} from "../../utils/admin/statsUtils";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

const GREEN = "#3BDB3D";
const PURPLE = "#5657C4";

const DAY_BARS = [
    { key: "confirmed", label: "statCompleted", color: "#C8F0C8" },
    { key: "avgServiceMinutes", label: "statAvgTimeService", color: "#FFF0A6" },
    { key: "workMinutes", label: "statWorkTime", color: "#8DB8EE" },
    { key: "idleMinutes", label: "statIdleTime", color: "#A9ACEF" },
];

function StatCard({ label, value, color }) {
    return (
        <View style={styles.outlineStatCard}>
            <Text style={styles.outlineStatLabel}>{label}</Text>
            <Text style={[styles.outlineStatValue, color && { color }]}>{value}</Text>
        </View>
    );
}

// stats = null: brak danych (np. po zakończeniu zmiany), wartości jako "-".
function StatGrid({ stats, idleLabel, t }) {
    const show = format => (stats ? format(stats) : "-");

    return (
        <>
            <View style={styles.statsRow}>
                <StatCard label={t.statCompleted} value={show(s => s.confirmed)} color={GREEN}/>
                <StatCard label={t.statAvgTimeService} value={show(s => s.avgServiceMinutes == null ? "—" : `${s.avgServiceMinutes} ${t.min}`)}/>
            </View>
            <View style={[styles.statsRow, styles.statsRowSpaced]}>
                <StatCard label={t.statWorkTime} value={show(s => formatDuration(s.workMinutes))}/>
                <StatCard label={idleLabel} value={show(s => formatDuration(s.idleMinutes))} color={PURPLE}/>
            </View>
        </>
    );
}

function PeriodHeader({ title, label, onPrev, onNext, nextDisabled, showExport = true }) {
    return (
        <>
            <View style={styles.periodHeader}>
                <Text style={[styles.sectionTitle, { fontSize: 17 }]}>{title}</Text>

                {/* TODO: eksport statystyk */}
                {showExport && (
                    <TouchableOpacity activeOpacity={0.7} onPress={() => Alert.alert("Eksport", "Eksport statystyk nie jest jeszcze dostępny.")}>
                        <Ionicons name="download-outline" size={22} color={PURPLE}/>
                    </TouchableOpacity>
                )}
            </View>

            <View style={styles.periodRow}>
                <View style={styles.periodPill}>
                    <Text style={styles.periodPillText}>{label}</Text>
                </View>

                <View style={styles.periodArrows}>
                    <TouchableOpacity style={styles.arrowButton} activeOpacity={0.7} onPress={onPrev}>
                        <Ionicons name="chevron-back" size={22} color="#111111"/>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.arrowButton, nextDisabled && { opacity: 0.35 }]}
                        activeOpacity={0.7}
                        disabled={nextDisabled}
                        onPress={onNext}
                    >
                        <Ionicons name="chevron-forward" size={22} color="#111111"/>
                    </TouchableOpacity>
                </View>
            </View>
        </>
    );
}

export default function AdminEmployeeStatisticScreen({ navigation, route }) {
    const { t } = useLanguage();
    const { user } = useAuth();
    const locale = t.locale || "en-GB";

    // Pracownik ogląda własne statystyki: bez karty pracownika i eksportu,
    // z sekcją "Dzisiaj" i rozwijaną listą dni tygodnia.
    const isOwn = user?.role === "employee";
    const [showAllDays, setShowAllDays] = useState(false);

    const employee = route?.params?.employee ?? {};
    const focused = useIsFocused();
    // Wybór dnia opiera się na dacie instytucji, nie na strefie telefonu.
    const today = new Date(`${toDateKey()}T12:00:00`);
    const currentWeek = startOfWeek(today);
    const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const [weekStart, setWeekStart] = useState(currentWeek);
    const [monthStart, setMonthStart] = useState(currentMonth);
    const nextMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
    const period = useEmployeeDailyStats(employee.id,
        [...daysBetween(weekStart, addDays(weekStart, 7)), ...daysBetween(monthStart, nextMonth), today], focused);
    const getEmployeeDailyStats = (_, day) => period.data[calendarKey(day)] ?? null;
    const live = getEmployeeDailyStats(employee, today);


    // WEEK
    const weekDays = daysBetween(weekStart, addDays(weekStart, 7));
    const weekDaily = weekDays.map(day => getEmployeeDailyStats(employee, day));
    const week = aggregateStats(weekDaily);

    const formatDate = date =>
        date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

    // Szczegóły dnia: dzisiaj w bieżącym tygodniu, w pozostałych poniedziałek.
    const dayIndex = weekStart.getTime() === currentWeek.getTime() ? (today.getDay() + 6) % 7 : 0;

    // Rozwinięta lista pokazuje wszystkie dni tygodnia, które już minęły.
    const visibleDays = showAllDays
        ? weekDays.map((day, index) => ({ day, stats: weekDaily[index] })).filter(item => item.stats)
        : [{ day: weekDays[dayIndex], stats: weekDaily[dayIndex] }];

    // TODAY
    const todayStats = aggregateStats([getEmployeeDailyStats(employee, today)]);

    // Słupki skalowane do najwyższej wartości danej metryki w tygodniu.
    const weekMax = key => Math.max(...weekDaily.map(day => day?.[key] ?? 0), 1);
    const formatBarValue = (key, value) =>
        value == null ? "—" : key === "confirmed" ? value : key === "avgServiceMinutes" ? `${value} ${t.min}` : formatDuration(value);

    // MONTH
    const month = aggregateStats(
        daysBetween(monthStart, nextMonth).map(day => getEmployeeDailyStats(employee, day))
    );

    return (
        <View style={styles.container}>
            <AdminBackHeader title={t.statisticTitle} navigation={navigation}/>

            <ScrollView
                contentContainerStyle={[styles.content, { paddingBottom: 60 }]}
                showsVerticalScrollIndicator={false}
            >
                {period.loading && <Text style={styles.fieldLabel}>Pobieranie statystyk…</Text>}
                {period.error && <Text style={styles.fieldLabel}>{period.error}</Text>}
                {/* EMPLOYEE */}
                {!isOwn && (
                    <View style={[styles.employeeCard, { marginTop: 24 }]}>
                        <EmployeeAvatar employee={employee}/>
                        <Text style={styles.employeeName}>{getEmployeeName(employee)}</Text>
                    </View>
                )}

                {/* LIVE */}
                <Text style={[styles.sectionTitle, { fontSize: 17, marginTop: isOwn ? 16 : 40, marginBottom: 16 }]}>
                    {t.liveStatistic}
                </Text>
                <StatGrid stats={live} idleLabel={t.statIdleTime} t={t}/>

                {/* TODAY */}
                {isOwn && (
                    <>
                        <View style={[styles.periodHeader, { marginBottom: 18 }]}>
                            <Text style={[styles.sectionTitle, { fontSize: 17 }]}>{t.today}</Text>

                            <View style={styles.periodPill}>
                                <Text style={styles.periodPillText}>{formatDate(today)}</Text>
                            </View>
                        </View>
                        <StatGrid
                            stats={todayStats ? { ...todayStats, idleMinutes: todayStats.avgIdleMinutes } : null}
                            idleLabel={t.statAvgIdleTime}
                            t={t}
                        />
                    </>
                )}

                {/* WEEK */}
                <PeriodHeader
                    title={t.statWeek}
                    label={`${formatDate(weekStart)} - ${formatDate(addDays(weekStart, 6))}`}
                    onPrev={() => setWeekStart(addDays(weekStart, -7))}
                    onNext={() => setWeekStart(addDays(weekStart, 7))}
                    nextDisabled={weekStart >= currentWeek}
                    showExport={!isOwn}
                />
                <StatGrid stats={week ? { ...week, idleMinutes: week.avgIdleMinutes } : null} idleLabel={t.statAvgIdleTime} t={t}/>

                {visibleDays.map(({ day, stats }) => (
                    <View key={day.toISOString()}>
                        <Text style={styles.dayTitle}>
                            {day.toLocaleDateString(locale, {
                                weekday: "short",
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                            })}
                        </Text>

                        {DAY_BARS.map(bar => {
                            const value = stats?.[bar.key];
                            const percent = ((value ?? 0) / weekMax(bar.key)) * 75;

                            return (
                                <View key={bar.key}>
                                    <Text style={styles.dayBarLabel}>{t[bar.label]}</Text>
                                    <View style={styles.dayBarRow}>
                                        <View style={[styles.dayBar, { width: `${Math.max(percent, 2)}%`, backgroundColor: bar.color }]}/>
                                        <Text style={styles.dayBarValue}>{formatBarValue(bar.key, value)}</Text>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                ))}

                {isOwn && (
                    <TouchableOpacity
                        style={[styles.outlineButton, { marginTop: 28 }]}
                        activeOpacity={0.7}
                        onPress={() => setShowAllDays(!showAllDays)}
                    >
                        <Text style={styles.outlineButtonText}>
                            {showAllDays ? t.showLess : t.adminMore}
                        </Text>
                    </TouchableOpacity>
                )}

                {/* MONTH */}
                <PeriodHeader
                    title={t.statMonth}
                    label={monthStart.toLocaleDateString(locale, { month: "long", year: "numeric" })}
                    onPrev={() => setMonthStart(new Date(monthStart.getFullYear(), monthStart.getMonth() - 1, 1))}
                    onNext={() => setMonthStart(nextMonth)}
                    nextDisabled={monthStart >= currentMonth}
                    showExport={!isOwn}
                />
                <StatGrid stats={month ? { ...month, idleMinutes: month.avgIdleMinutes } : null} idleLabel={t.statAvgIdleTime} t={t}/>
            </ScrollView>
        </View>
    );
}
