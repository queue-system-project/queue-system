import * as adminApi from "../../api/admin/adminApi";
import { useAdminMutation } from "../../hooks/useAdminMutation";
// Ekran odczytuje dane wybranej instytucji z API, zamiast modyfikować makiety.
import { withAdminPanel } from "../../components/admin/withAdminPanel";
import React, { useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import AdminSearchBar from "../../components/admin/AdminSearchBar";
import ConfirmDeleteModal from "../../components/admin/ConfirmDeleteModal";
import EmployeeAvatar, { getEmployeeName } from "../../components/admin/EmployeeAvatar";

import { useLanguage } from "../../context/LanguageContext";
import { useMessage } from "../../context/MessageContext";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

function AdminServiceDetailsScreen({ panel, navigation, route }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();

    const service = panel.services.find(row => row.id === route?.params?.service?.id) ?? route?.params?.service ?? {};

    // Odczyt przypisań jest aktualizowany także po częściowo odrzuconym zapisie.
    const assignedIds =
        panel.employees
            .filter(employee => (employee.service_ids ?? []).includes(service.id))
            .map(employee => employee.id);
    const [selectedIds, setSelectedIds] = useState(assignedIds);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [deleteVisible, setDeleteVisible] = useState(false);

    // Lista odświeża się po powrocie z edycji pracownika.
    useIsFocused();

    const employees = panel.employees.filter(employee => assignedIds.includes(employee.id));

    const query = search.trim().toLowerCase();
    const pickerEmployees = panel.employees.filter(employee =>
        getEmployeeName(employee).toLowerCase().includes(query)
    );

    const isDirty =
        selectedIds.length !== assignedIds.length ||
        selectedIds.some(id => !assignedIds.includes(id));

    const toggleEmployee = id => {
        setSelectedIds(current =>
            current.includes(id) ? current.filter(item => item !== id) : [...current, id]
        );
    };

    const handleDelete = () => mutate(async () => {
        await adminApi.deleteService(service.id);
        setDeleteVisible(false);
        showMessage(t.serviceDeleted, "success");
        navigation.goBack();
    });

    const handleSave = () => mutate(async () => {
        // Zapis każdego przypisania jest niezależny; po błędzie ponownie odczytujemy stan serwera.
        for (const employee of panel.employees) {
            const ids = employee.service_ids ?? [];
            const should = selectedIds.includes(employee.id);
            if (should !== ids.includes(service.id)) await adminApi.saveEmployeeServices(employee.id,
                should ? [...ids, service.id] : ids.filter(id => id !== service.id));
        }
        setPickerOpen(false);
        setSearch("");
        showMessage(t.serviceEmployeesSaved, "success");
    });

    return (
        <View style={styles.container}>
            <AdminBackHeader
                title={t.serviceDetailsTitle}
                navigation={navigation}
                actionIcon="pencil"
                onAction={() => navigation.navigate("AdminEditService", { service })}
            />

            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
            >
                <View style={[styles.statsRow, { marginTop: 24 }]}>
                    <View style={[styles.liveCard, styles.liveCardGrey]}>
                        <Text style={[styles.liveCardLabel, styles.liveCardTextDark]}>{t.maxQueueLength}</Text>
                        <Text style={[styles.liveCardValue, styles.liveCardTextDark]}>{service.max_queue_length}</Text>
                    </View>

                    <View style={[styles.liveCard, styles.liveCardGrey]}>
                        <Text style={[styles.liveCardLabel, styles.liveCardTextDark]}>{t.durationLabel}</Text>
                        <Text style={[styles.liveCardValue, styles.liveCardTextDark]}>
                            {service.standard_duration} {t.min}
                        </Text>
                    </View>
                </View>

                {/* SERVICE */}
                <Text style={styles.subsectionTitle}>{t.serviceSection}</Text>

                <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>{t.serviceNameLabel}</Text>
                    <Text style={styles.infoValue}>{service.name}</Text>
                </View>

                {!!service.description && (
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>{t.serviceDescriptionLabel}</Text>
                        <Text style={styles.infoValue}>{service.description}</Text>
                    </View>
                )}

                {/* EMPLOYEES */}
                <View style={[styles.sectionHeader, { marginBottom: 4 }]}>
                    <Text style={[styles.sectionTitle, { fontSize: 17 }]}>{t.navEmployees}</Text>

                    <TouchableOpacity
                        style={[styles.smallButton, !isDirty && { opacity: 0.5 }]}
                        activeOpacity={0.85}
                        disabled={!isDirty}
                        onPress={handleSave}
                    >
                        <Ionicons name="checkmark" size={14} color="#FFFFFF"/>
                        <Text style={styles.smallButtonText}>{t.adminSave}</Text>
                    </TouchableOpacity>
                </View>

                <TouchableOpacity
                    style={[styles.field, { marginTop: 12 }]}
                    activeOpacity={0.8}
                    onPress={() => { setSelectedIds(assignedIds); setPickerOpen(!pickerOpen); }}
                >
                    <Text style={[styles.fieldText, styles.fieldPlaceholder]}>{t.chooseEmployee}</Text>
                    <Ionicons name={pickerOpen ? "chevron-up" : "chevron-down"} size={20} color="#111111"/>
                </TouchableOpacity>

                {pickerOpen ? (
                    <View style={styles.employeePicker}>
                        <AdminSearchBar
                            value={search}
                            onChangeText={setSearch}
                            placeholder={t.searchForEmployee}
                            style={styles.employeePickerSearch}
                        />

                        {pickerEmployees.length === 0 ? (
                            <Text style={styles.emptyText}>{t.adminNoEmployees}</Text>
                        ) : (
                            pickerEmployees.map((employee, index) => {
                                const checked = selectedIds.includes(employee.id);

                                return (
                                    <TouchableOpacity
                                        key={employee.id}
                                        style={[
                                            styles.employeePickerRow,
                                            index === pickerEmployees.length - 1 && { borderBottomWidth: 0 },
                                        ]}
                                        activeOpacity={0.7}
                                        onPress={() => toggleEmployee(employee.id)}
                                    >
                                        <EmployeeAvatar employee={employee} size={48}/>
                                        <Text style={styles.employeePickerName}>{getEmployeeName(employee)}</Text>

                                        <View style={[styles.checkCircle, checked && styles.checkCircleActive]}>
                                            <Ionicons
                                                name="checkmark"
                                                size={12}
                                                color={checked ? "#FFFFFF" : "#858585"}
                                            />
                                        </View>
                                    </TouchableOpacity>
                                );
                            })
                        )}
                    </View>
                ) : employees.length === 0 ? (
                    <Text style={styles.emptyText}>{t.adminNoEmployees}</Text>
                ) : (
                    employees.map(employee => (
                        <TouchableOpacity
                            key={employee.id}
                            style={styles.employeeCard}
                            activeOpacity={0.8}
                            onPress={() => navigation.navigate("AdminEmployeeDetails", { employee })}
                        >
                            <EmployeeAvatar employee={employee}/>
                            <Text style={styles.employeeName}>{getEmployeeName(employee)}</Text>
                        </TouchableOpacity>
                    ))
                )}

                <TouchableOpacity
                    style={[styles.dangerButton, { marginTop: 60 }]}
                    activeOpacity={0.7}
                    onPress={() => setDeleteVisible(true)}
                >
                    <Text style={styles.dangerButtonText}>{t.deleteService}</Text>
                </TouchableOpacity>
            </ScrollView>

            <ConfirmDeleteModal
                visible={deleteVisible}
                question={t.deleteServiceQuestion}
                confirmLabel={t.deleteService}
                onCancel={() => setDeleteVisible(false)}
                onConfirm={handleDelete}
            />
        </View>
    );
}

export default withAdminPanel(AdminServiceDetailsScreen);
