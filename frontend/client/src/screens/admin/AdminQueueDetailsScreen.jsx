// Ekran odczytuje dane wybranej instytucji z API, zamiast modyfikować makiety.
import { withAdminPanel } from "../../components/admin/withAdminPanel";
import React, { useEffect, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";

import BottomNavigation from "../../components/BottomNavigation";
import AdminBackHeader from "../../components/admin/AdminBackHeader";
import EmployeeAvatar, { getEmployeeName } from "../../components/admin/EmployeeAvatar";
import RoomBadge from "../../components/admin/RoomBadge";
import QueueBreakdownCard from "../../components/admin/QueueBreakdownCard";
import AppointmentsLineChart from "../../components/admin/AppointmentsLineChart";
import { getQueueLengthHistory } from "../../api/employee/employeeApi";
import { toHourlyPoints } from "../../utils/admin/queueLengthHistory";

import { useLanguage } from "../../context/LanguageContext";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

function LiveCard({ label, value, light }) {
    return (
        <View style={[styles.liveCard, light && styles.liveCardLight]}>
            <Text style={[styles.liveCardLabel, light && styles.liveCardTextDark]}>{label}</Text>
            <Text style={[styles.liveCardValue, light && styles.liveCardTextDark]}>{value}</Text>
        </View>
    );
}

function AdminQueueDetailsScreen({ panel, navigation, route }) {
    const { t } = useLanguage();

    const queue = panel.queues.find(row => row.id === route?.params?.queue?.id) ?? route?.params?.queue ?? {};
    const { service, employee, stats } = queue;

    // Historia długości kolejki z dzisiejszego dnia instytucji (GET /queue-length-history).
    const [lengthHistory, setLengthHistory] = useState([]);
    const institutionId = panel.institution?.id;
    const serviceId = service?.id;

    useEffect(() => {
        if (!institutionId || !serviceId) return undefined;

        let active = true;

        getQueueLengthHistory(institutionId, serviceId)
            .then(points => active && setLengthHistory(points))
            .catch(() => active && setLengthHistory([]));

        return () => {
            active = false;
        };
    }, [institutionId, serviceId]);

    const hourlyLength = toHourlyPoints(lengthHistory);

    return (
        <View style={styles.container}>
            <AdminBackHeader title={service.name} navigation={navigation}/>

            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
            >
                <Text style={styles.queueDuration}>
                    {service.standard_duration} {t.min}
                </Text>

                {!!service.description && (
                    <Text style={styles.queueDescription}>{service.description}</Text>
                )}

                {/* EMPLOYEE */}
                <View style={[styles.employeeCard, { marginTop: 26 }]}>
                    <EmployeeAvatar employee={employee}/>

                    <Text style={styles.employeeName} numberOfLines={2}>
                        {getEmployeeName(employee)}
                    </Text>

                    <RoomBadge room={employee.room}/>
                </View>

                {/* LIVE STATISTIC */}
                <Text style={styles.detailsSectionTitle}>{t.liveStatistic}</Text>

                <View style={styles.statsRow}>
                    <LiveCard label={t.queueLoad} value={queue.queue}/>
                    <LiveCard label={t.delayTime} value={`+ ${Number(queue.delay) || 0} ${t.min}`}/>
                </View>

                <QueueBreakdownCard stats={stats}/>

                {/* QUEUE LENGTH HISTORY */}
                <Text style={styles.detailsSectionTitle}>{t.queueLengthHistory}</Text>

                {hourlyLength.length > 0 ? (
                    <AppointmentsLineChart data={hourlyLength}/>
                ) : (
                    <Text style={styles.queueDescription}>{t.queueLengthHistoryEmpty}</Text>
                )}

                <View style={[styles.statsRow, styles.statsRowSpaced]}>
                    <LiveCard label={t.maxQueueLength} value={stats.maxQueueLength} light/>
                    <LiveCard label={t.remainingSpots} value={queue.spots} light/>
                </View>

                <TouchableOpacity
                    style={styles.outlineButton}
                    activeOpacity={0.7}
                    onPress={() => navigation.navigate("AdminAppointments", { queueId: queue.id })}
                >
                    <Text style={styles.outlineButtonText}>{t.viewAllAppointments}</Text>
                </TouchableOpacity>
            </ScrollView>

            <BottomNavigation navigation={navigation} active="queues"/>
        </View>
    );
}

export default withAdminPanel(AdminQueueDetailsScreen);
