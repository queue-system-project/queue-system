import React, { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import BottomNavigation from "../../components/BottomNavigation";
import AdminSearchBar from "../../components/admin/AdminSearchBar";
import AppointmentCard, { getAppointmentClientName } from "../../components/admin/AppointmentCard";
import QueueBreakdownCard from "../../components/admin/QueueBreakdownCard";
import EmployeePanelState from "../../components/employee/EmployeePanelState";

import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { useMessage } from "../../context/MessageContext";
import { startAppointment, useEmployeePanel } from "../../store/employeePanelStore";
import { isShiftActive } from "../../utils/employee/shift";
import { adminScreensStyles as adminStyles } from "../../styles/admin/adminScreensStyle";
import { employeePanelStyles as styles } from "../../styles/employee/employeePanelStyle";

// Klienci, którzy jeszcze mogą zostać obsłużeni dziś (anulowani i obsłużeni odpadają).
// Pominięci i nieobecni nie wracają do listy oczekujących.
const UPCOMING_STATUSES = ["waiting", "confirmed"];

function LiveCard({ label, value }) {
    return (
        <View style={adminStyles.liveCard}>
            <Text style={adminStyles.liveCardLabel}>{label}</Text>
            <Text style={adminStyles.liveCardValue}>{value}</Text>
        </View>
    );
}

function EmptyMessage({ title, text, centered }) {
    return (
        <View style={[styles.emptyBox, centered && styles.emptyBoxCentered]}>
            <Text style={styles.emptyTitle}>{title}</Text>
            {!!text && <Text style={styles.emptyText}>{text}</Text>}
        </View>
    );
}

export default function EmployeeQueueScreen({ navigation }) {
    const { t } = useLanguage();
    const { user } = useAuth();
    const { showMessage } = useMessage();

    const [search, setSearch] = useState("");
    const [starting, setStarting] = useState(false);

    const panel = useEmployeePanel(user);
    const { employee, entries, current: currentEntry, stats } = panel;
    const shiftActive = isShiftActive(employee);

    // Po zakończeniu zmiany: podsumowanie dnia, nikt nie jest obsługiwany ani nie czeka.
    const cards = shiftActive
        ? [
            { label: t.queueLoad, value: stats.queueLoad },
            { label: t.delayTime, value: `+ ${stats.delayMinutes} ${t.min}` },
        ]
        : [
            { label: t.statTotal, value: stats.totalToday ?? 0 },
            { label: t.maxDelayTime, value: `${stats.maxDelayMinutes ?? 0} ${t.min}` },
        ];
    const breakdown = shiftActive ? stats : { ...stats, inService: null, waiting: null };

    const query = search.trim().toLowerCase();
    const matches = item => getAppointmentClientName(item, t).toLowerCase().includes(query);

    const remaining = entries.filter(item => UPCOMING_STATUSES.includes(item.status) && matches(item));
    const next = remaining.find(item => item.raw_status === "confirmed") ?? null;
    const upcoming = remaining.filter(item => item !== next);
    const current = currentEntry && matches(currentEntry) ? currentEntry : null;

    // Kliknięcie w kartę klienta otwiera jego szczegóły.
    const openDetails = item => navigation.navigate("EmployeeClientDetails", { appointmentId: item.id });

    const handleStart = async () => {
        setStarting(true);
        try {
            await startAppointment(next.id);
            navigation.navigate("EmployeeAppointment");
        } catch (error) {
            showMessage(error.message || t.actionFailed, "error");
        } finally {
            setStarting(false);
        }
    };

    const renderQueue = () => {
        if (query && !current && remaining.length === 0) {
            return <EmptyMessage title={t.noClientsFound}/>;
        }

        return (
            <>
                <Text style={[styles.queueSectionTitle, { marginTop: 24 }]}>{t.currentClient}</Text>
                {current ? (
                    <AppointmentCard appointment={current} onPress={() => openDetails(current)}>
                        <TouchableOpacity
                            style={styles.cardButton}
                            activeOpacity={0.85}
                            onPress={() => navigation.navigate("EmployeeAppointment")}
                        >
                            <Text style={styles.cardButtonText}>{t.goToAppointment}</Text>
                        </TouchableOpacity>
                    </AppointmentCard>
                ) : (
                    <EmptyMessage title={t.noCurrentAppointment} text={t.noCurrentAppointmentText}/>
                )}

                {next && (
                    <>
                        <Text style={styles.queueSectionTitle}>{t.nextClient}</Text>
                        <AppointmentCard appointment={next} onPress={() => openDetails(next)}>
                            {/* Nowa wizyta dopiero po zakończeniu bieżącej. */}
                            {!currentEntry && (
                                <TouchableOpacity
                                    style={[styles.cardButton, starting && { opacity: 0.6 }]}
                                    activeOpacity={0.85}
                                    disabled={starting}
                                    onPress={handleStart}
                                >
                                    <Text style={styles.cardButtonText}>{t.startAppointment}</Text>
                                </TouchableOpacity>
                            )}
                        </AppointmentCard>
                    </>
                )}

                {upcoming.length > 0 && (
                    <>
                        <Text style={styles.queueSectionTitle}>{t.upcomingClient}</Text>
                        {upcoming.map(item => (
                            <AppointmentCard key={item.id} appointment={item} onPress={() => openDetails(item)}/>
                        ))}
                    </>
                )}

                {!next && upcoming.length === 0 && !query && (
                    <EmptyMessage title={t.queueEmpty} text={t.queueEmptyText}/>
                )}
            </>
        );
    };

    return (
        <View style={adminStyles.container}>
            <View style={adminStyles.header}>
                <Text style={adminStyles.headerTitle}>{t.employeeQueueTitle}</Text>

                <TouchableOpacity
                    style={adminStyles.notificationButton}
                    activeOpacity={0.7}
                    onPress={() => navigation.navigate("Notifications")}
                >
                    <Ionicons name="notifications" size={25} color="#111111"/>
                </TouchableOpacity>
            </View>

            {employee ? (
                <ScrollView
                    contentContainerStyle={styles.queueContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={[adminStyles.statsRow, { marginTop: 24 }]}>
                        {cards.map(card => (
                            <LiveCard key={card.label} label={card.label} value={card.value}/>
                        ))}
                    </View>

                    <QueueBreakdownCard stats={breakdown}/>

                    <AdminSearchBar
                        value={search}
                        onChangeText={setSearch}
                        placeholder={t.searchClientName}
                        style={styles.searchBar}
                    />

                    {/* Stan serwera pozostaje widoczny także po końcu grafiku. */}
                    {renderQueue()}
                </ScrollView>
            ) : (
                <EmployeePanelState panel={panel} user={user}/>
            )}

            <BottomNavigation navigation={navigation} active="queue"/>
        </View>
    );
}
