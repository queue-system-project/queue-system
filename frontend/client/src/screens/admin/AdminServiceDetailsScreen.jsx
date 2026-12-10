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
import { adminServicesMock } from "../../constants/admin/adminInstitutionMock";
import { adminEmployeesMock } from "../../constants/admin/adminEmployeesMock";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

export default function AdminServiceDetailsScreen({ navigation, route }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();

    // TODO: podmienić na dane usługi i przypisanych pracowników z API.
    const service = route?.params?.service ?? adminServicesMock[0];

    const [assignedIds, setAssignedIds] = useState(() =>
        adminEmployeesMock
            .filter(employee => (employee.service_ids ?? []).includes(service.id))
            .map(employee => employee.id)
    );
    const [selectedIds, setSelectedIds] = useState(assignedIds);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [deleteVisible, setDeleteVisible] = useState(false);

    // Odświeża listę po powrocie (np. po usunięciu pracownika z mocka).
    useIsFocused();

    const employees = adminEmployeesMock.filter(employee => assignedIds.includes(employee.id));

    const query = search.trim().toLowerCase();
    const pickerEmployees = adminEmployeesMock.filter(employee =>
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

    const handleDelete = () => {
        // TODO: usunąć usługę przez API (DELETE /api/services/{id}). Do tego czasu
        // usuwamy ją z mocka i z usług pracowników.
        const index = adminServicesMock.findIndex(item => item.id === service.id);
        if (index !== -1) adminServicesMock.splice(index, 1);

        adminEmployeesMock.forEach(employee => {
            employee.service_ids = (employee.service_ids ?? []).filter(id => id !== service.id);
        });

        setDeleteVisible(false);
        showMessage(t.serviceDeleted, "success");
        navigation.goBack();
    };

    const handleSave = () => {
        // TODO: zapisać przypisanie pracowników do usługi przez API. Do tego czasu
        // aktualizujemy mock, żeby zmiana była widoczna w profilu pracownika.
        adminEmployeesMock.forEach(employee => {
            const ids = employee.service_ids ?? [];
            const has = ids.includes(service.id);
            const should = selectedIds.includes(employee.id);

            if (should && !has) employee.service_ids = [...ids, service.id];
            if (!should && has) employee.service_ids = ids.filter(id => id !== service.id);
        });

        setAssignedIds(selectedIds);
        setPickerOpen(false);
        setSearch("");
        showMessage(t.serviceEmployeesSaved, "success");
    };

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
                    onPress={() => setPickerOpen(!pickerOpen)}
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
