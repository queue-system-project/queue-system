import React, { useEffect, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import BottomNavigation from "../../components/BottomNavigation";
import ConfirmDeleteModal from "../../components/admin/ConfirmDeleteModal";
import { ClientCard, NotesCard, ServiceSection } from "../../components/employee/AppointmentDetails";

import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { useMessage } from "../../context/MessageContext";
import EmployeePanelState from "../../components/employee/EmployeePanelState";
import { cancelAppointment, endAppointment, useEmployeePanel } from "../../store/employeePanelStore";
import { isShiftActive } from "../../utils/employee/shift";
import { adminScreensStyles as adminStyles } from "../../styles/admin/adminScreensStyle";
import { employeePanelStyles as styles } from "../../styles/employee/employeePanelStyle";

const pad = value => String(value).padStart(2, "0");

// Czas od rozpoczęcia wizyty w formacie "mm : ss" (odświeżany co sekundę).
function useElapsed(startedAt) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (!startedAt) return undefined;

        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [startedAt]);

    if (!startedAt) return "00 : 00";

    const seconds = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
    return `${pad(Math.floor(seconds / 60))} : ${pad(seconds % 60)}`;
}

function CurrentAppointment({ appointment, employee, busy, onEnd, onCancel }) {
    const { t } = useLanguage();
    const elapsed = useElapsed(appointment.started_at);

    return (
        <ScrollView
            contentContainerStyle={styles.appointmentContent}
            showsVerticalScrollIndicator={false}
        >
            <ClientCard appointment={appointment} timer={elapsed}/>
            <NotesCard note={appointment.note}/>
            <ServiceSection appointment={appointment} employee={employee}/>

            <TouchableOpacity
                style={[styles.primaryButton, busy && { opacity: 0.6 }]}
                activeOpacity={0.85}
                disabled={busy}
                onPress={onEnd}
            >
                <Text style={styles.primaryButtonText}>{t.endAppointment}</Text>
            </TouchableOpacity>

            <TouchableOpacity
                style={styles.cancelAppointmentButton}
                activeOpacity={0.7}
                disabled={busy}
                onPress={onCancel}
            >
                <Text style={styles.cancelAppointmentText}>{t.cancelAppointment}</Text>
            </TouchableOpacity>
        </ScrollView>
    );
}

export default function EmployeeAppointmentScreen({ navigation }) {
    const { t } = useLanguage();
    const { user } = useAuth();
    const { showMessage } = useMessage();
    const [cancelVisible, setCancelVisible] = useState(false);
    const [busy, setBusy] = useState(false);

    const panel = useEmployeePanel(user);
    const { employee, current } = panel;
    const shiftActive = isShiftActive(employee);

    const run = async (action, successMessage) => {
        setBusy(true);
        try {
            await action(current.id);
            showMessage(successMessage, "success");
        } catch (error) {
            showMessage(
                error.message === "VISIT_ID_MISSING" ? t.visitIdMissing : error.message || t.actionFailed,
                "error"
            );
        } finally {
            setBusy(false);
        }
    };

    const handleEnd = () => run(endAppointment, t.appointmentEnded);

    const handleCancel = () => {
        setCancelVisible(false);
        run(cancelAppointment, t.appointmentCancelled);
    };

    return (
        <View style={adminStyles.container}>
            <View style={adminStyles.header}>
                <Text style={adminStyles.headerTitle}>{t.employeeAppointmentTitle}</Text>

                <TouchableOpacity
                    style={adminStyles.notificationButton}
                    activeOpacity={0.7}
                    onPress={() => navigation.navigate("Notifications")}
                >
                    <Ionicons name="notifications" size={25} color="#111111"/>
                </TouchableOpacity>
            </View>

            {!employee ? (
                <EmployeePanelState panel={panel} user={user}/>
            ) : current ? (
                <CurrentAppointment
                    appointment={current}
                    employee={employee}
                    busy={busy}
                    onEnd={handleEnd}
                    onCancel={() => setCancelVisible(true)}
                />
            ) : (
                <View style={[styles.emptyBox, styles.emptyBoxCentered, { paddingBottom: 130 }]}>
                    <Text style={styles.emptyTitle}>
                        {shiftActive ? t.noCurrentAppointment : t.shiftEnded}
                    </Text>
                    <Text style={styles.emptyText}>
                        {shiftActive ? t.noCurrentAppointmentText : t.shiftEndedText}
                    </Text>

                    {!shiftActive && (
                        <TouchableOpacity
                            style={styles.primaryButton}
                            activeOpacity={0.85}
                            onPress={() => navigation.navigate("AdminEmployeeStatistic", { employee })}
                        >
                            <Text style={styles.primaryButtonText}>{t.viewStatistic}</Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}

            <BottomNavigation navigation={navigation} active="appointment"/>

            <ConfirmDeleteModal
                visible={cancelVisible}
                question={t.modalTitleAppointment}
                confirmLabel={t.cancelAppointment}
                cancelLabel={t.keepAppointment}
                onCancel={() => setCancelVisible(false)}
                onConfirm={handleCancel}
            />
        </View>
    );
}
