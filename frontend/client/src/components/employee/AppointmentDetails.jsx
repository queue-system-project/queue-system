import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import EmployeeAvatar, { getEmployeeName } from "../admin/EmployeeAvatar";
import RoomBadge from "../admin/RoomBadge";
import { getAppointmentClientName } from "../admin/AppointmentCard";

import { useLanguage } from "../../context/LanguageContext";
import { APPOINTMENT_STATUSES } from "../../constants/admin/appointmentStatuses";
import { adminScreensStyles as adminStyles } from "../../styles/admin/adminScreensStyle";
import { employeePanelStyles as styles } from "../../styles/employee/employeePanelStyle";

// Wspólne bloki ekranu wizyty i szczegółów klienta w kolejce.

// Karta klienta: opcjonalny pasek z timerem, dane kontaktowe i status.
export function ClientCard({ appointment, timer }) {
    const { t } = useLanguage();
    const status = APPOINTMENT_STATUSES[appointment.status] ?? APPOINTMENT_STATUSES.waiting;

    return (
        <View style={styles.clientCard}>
            {!!timer && (
                <View style={styles.timerBand}>
                    <Text style={styles.timerLabel}>{t.timerAppointment}</Text>
                    <Text style={styles.timerValue}>{timer}</Text>
                </View>
            )}

            <View style={styles.clientRow}>
                <View style={styles.clientAvatarLarge}>
                    <Ionicons name="person-outline" size={34} color="#111111"/>
                </View>

                <View style={styles.clientInfo}>
                    <View style={styles.clientNameRow}>
                        <Text style={styles.clientName} numberOfLines={2}>
                            {getAppointmentClientName(appointment, t)}
                        </Text>

                        <View style={[adminStyles.statusBadge, styles.clientStatus, { backgroundColor: status.color }]}>
                            <Text style={adminStyles.statusText}>{t[status.label]}</Text>
                        </View>
                    </View>

                    {!!appointment.client?.phone && (
                        <Text style={styles.clientContact} numberOfLines={1}>{appointment.client.phone}</Text>
                    )}
                    {!!appointment.client?.email && (
                        <Text style={styles.clientContact} numberOfLines={1}>{appointment.client.email}</Text>
                    )}
                    {!appointment.client?.first_name && (
                        <Text style={styles.clientContact}>{t.clientDataHidden}</Text>
                    )}
                </View>
            </View>
        </View>
    );
}

export function NotesCard({ note }) {
    const { t } = useLanguage();

    return (
        <View style={styles.notesCard}>
            <Text style={styles.notesTitle}>{t.appointmentNotesTitle}</Text>
            <Text style={[styles.notesText, !note && styles.notesEmpty]}>
                {note || t.noAppointmentNotes}
            </Text>
        </View>
    );
}

// Sekcja "Usługa": nazwa, czas trwania, termin i pracownik z gabinetem.
export function ServiceSection({ appointment, employee }) {
    const { t } = useLanguage();
    const start = appointment.start ? new Date(appointment.start) : null;
    const locale = t.locale || "en-GB";

    return (
        <>
            <Text style={styles.appointmentSectionTitle}>{t.serviceSection}</Text>

            <View style={adminStyles.card}>
                <View style={adminStyles.appointmentTop}>
                    <View style={adminStyles.appointmentService}>
                        <Text style={adminStyles.serviceName}>{appointment.service.name}</Text>
                        <Text style={adminStyles.duration}>
                            {appointment.service.standard_duration} {t.min}
                        </Text>
                    </View>

                    {!!start && <View style={adminStyles.appointmentBadges}>
                        <View style={adminStyles.dateBadge}>
                            <Text style={adminStyles.badgeText}>
                                {start.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}
                            </Text>
                        </View>

                        <View style={adminStyles.timeBadge}>
                            <Ionicons name="time-outline" size={12} color="#111111"/>
                            <Text style={adminStyles.badgeText}>
                                {start.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false })}
                            </Text>
                        </View>
                    </View>}
                </View>

                <View style={adminStyles.divider}/>

                <View style={adminStyles.employeeRow}>
                    <EmployeeAvatar employee={employee}/>
                    <Text style={adminStyles.employeeName} numberOfLines={2}>
                        {getEmployeeName(employee)}
                    </Text>
                    {!!employee.room && <RoomBadge room={employee.room}/>}
                </View>
            </View>
        </>
    );
}
