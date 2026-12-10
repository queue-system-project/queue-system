// Ręczna nieobecność dotyczy wyłącznie potwierdzonego zapisu.
import React, { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import ConfirmDeleteModal from "../../components/admin/ConfirmDeleteModal";
import { ClientCard, NotesCard, ServiceSection } from "../../components/employee/AppointmentDetails";

import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { useMessage } from "../../context/MessageContext";
import { markClientMissed, useEmployeePanel } from "../../store/employeePanelStore";
import { adminScreensStyles as adminStyles } from "../../styles/admin/adminScreensStyle";
import { employeePanelStyles as styles } from "../../styles/employee/employeePanelStyle";

// Szczegóły klienta z kolejki (podgląd po kliknięciu w kartę).
export default function EmployeeClientDetailsScreen({ navigation, route }) {
    const { t } = useLanguage();
    const { user } = useAuth();
    const { showMessage } = useMessage();
    const [missedVisible, setMissedVisible] = useState(false);
    const [busy, setBusy] = useState(false);

    const { employee, entries } = useEmployeePanel(user);
    const appointment = entries.find(item => item.id === route.params?.appointmentId);

    const handleMissed = async () => {
        setMissedVisible(false);
        setBusy(true);
        try {
            await markClientMissed(appointment.id);
            showMessage(t.clientMarkedMissed, "success");
            navigation.goBack();
        } catch (error) {
            showMessage(error.message || t.actionFailed, "error");
        } finally {
            setBusy(false);
        }
    };

    return (
        <View style={adminStyles.container}>
            <AdminBackHeader title={t.clientDetailsTitle} navigation={navigation}/>

            {appointment && employee ? (
                <ScrollView
                    contentContainerStyle={[styles.appointmentContent, { paddingBottom: 40 }]}
                    showsVerticalScrollIndicator={false}
                >
                    <ClientCard appointment={appointment}/>
                    <NotesCard note={appointment.note}/>
                    <ServiceSection appointment={appointment} employee={employee}/>

                    {appointment.status === "in_service" && (
                        <TouchableOpacity
                            style={styles.primaryButton}
                            activeOpacity={0.85}
                            onPress={() => navigation.navigate("EmployeeAppointment")}
                        >
                            <Text style={styles.primaryButtonText}>{t.goToAppointment}</Text>
                        </TouchableOpacity>
                    )}

                    {appointment.raw_status === "confirmed" && (
                        <TouchableOpacity
                            style={[styles.cancelAppointmentButton, busy && { opacity: 0.6 }]}
                            activeOpacity={0.7}
                            disabled={busy}
                            onPress={() => setMissedVisible(true)}
                        >
                            <Text style={styles.cancelAppointmentText}>{t.markMissed}</Text>
                        </TouchableOpacity>
                    )}
                </ScrollView>
            ) : (
                <View style={[styles.emptyBox, styles.emptyBoxCentered]}>
                    <Text style={styles.emptyTitle}>{t.clientNotFound}</Text>
                </View>
            )}

            <ConfirmDeleteModal
                visible={missedVisible}
                question={t.markMissedQuestion}
                confirmLabel={t.markMissed}
                cancelLabel={t.keepAppointment}
                onCancel={() => setMissedVisible(false)}
                onConfirm={handleMissed}
            />
        </View>
    );
}
