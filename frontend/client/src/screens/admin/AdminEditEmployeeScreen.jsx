import WorkingIntervalsEditor from "../../components/admin/WorkingIntervalsEditor";
import { normalizeIntervals, validateIntervals } from "../../utils/adminSchedule";
import * as adminApi from "../../api/admin/adminApi";
import { useAdminMutation } from "../../hooks/useAdminMutation";
// Ekran odczytuje dane wybranej instytucji z API, zamiast modyfikować makiety.
import { withAdminPanel } from "../../components/admin/withAdminPanel";
import React, { useState } from "react";
import { ScrollView, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import AdminSelect from "../../components/admin/AdminSelect";
import EmployeeAvatar from "../../components/admin/EmployeeAvatar";

import { useLanguage } from "../../context/LanguageContext";
import { useMessage } from "../../context/MessageContext";
import { isValidEmail } from "../../constants/admin/adminFormOptions";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

const EMPTY_EMPLOYEE = {
    title: "",
    first_name: "",
    last_name: "",
    email: "",
    room: null,
    status: "offline",
    profile_image: null,
    service_ids: [],
    working_hours: [0, 1, 2, 3, 4].map(day => ({ day_of_week: day, start_time: "10:00", end_time: "17:00" })),
    holidays: [],
};

function AdminEditEmployeeScreen({ panel, navigation, route }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();

    // mode "create": pracownikiem zostaje istniejące konto wyszukane po e-mailu (bez zaproszeń).
    const isCreate = route?.params?.mode === "create";
    const employee = isCreate
        ? EMPTY_EMPLOYEE
        : panel.employees.find(row => row.id === route?.params?.employee?.id) ?? route?.params?.employee ?? {};

    const [lookupEmail, setLookupEmail] = useState("");
    const [account, setAccount] = useState(null);
    const [room, setRoom] = useState(employee.room ?? null);
    const [serviceIds, setServiceIds] = useState(employee.service_ids ?? []);
    const [intervals, setIntervals] = useState(() => normalizeIntervals(employee.working_hours ?? []));
    const [inheritHours, setInheritHours] = useState(Boolean(employee.inherits_institution));

    // Dane konta zmienia jego właściciel, więc pola imienia i e-maila są tylko do odczytu.
    const person = isCreate ? account ?? {} : employee;

    const serviceOptions = panel.services
        .filter(service => !serviceIds.includes(service.id))
        .map(service => ({ value: service.id, label: service.name }));

    const selectedServices = panel.services.filter(service => serviceIds.includes(service.id));

    const handleLookup = async () => {
        const value = lookupEmail.trim();
        if (!isValidEmail(value)) {
            showMessage(t.invalidEmailAddress, "error");
            return;
        }
        try {
            const found = await adminApi.findUserByEmail(panel.institution.id, value);
            setAccount(found);
            if (found.already_employee) showMessage(t.employeeAlreadyAssigned, "error");
        } catch (error) {
            setAccount(null);
            showMessage(error.message === "User not found" ? t.employeeLookupNotFound : error.message, "error");
        }
    };

    const handleSave = () => {
        if (isCreate && !account) {
            showMessage(t.employeeLookupRequired, "error");
            return;
        }
        if (isCreate && account.already_employee) {
            showMessage(t.employeeAlreadyAssigned, "error");
            return;
        }
        if (!inheritHours && !intervals.length) {
            showMessage(t.employeeNoHours, "error");
            return;
        }
        try { validateIntervals(intervals, t); } catch (error) { showMessage(error.message, "error"); return; }

        const values = { ...employee, room, service_ids: serviceIds };

        mutate(async () => {
            if (isCreate) {
                const created = await adminApi.createEmployee(panel.institution.id, { ...values, user_id: account.id });
                // Pusty grafik oznacza dziedziczenie godzin instytucji, więc zapis jest potrzebny tylko dla własnych godzin.
                if (!inheritHours) await adminApi.saveEmployeeHours(created.id, intervals);
                showMessage(t.createEmployeeSaved, "success");
            } else {
                await adminApi.saveEmployeeHours(employee.id, inheritHours ? [] : intervals);
                try { await adminApi.saveEmployee(employee.id, values); }
                catch (error) { throw new Error(`${t.employeeAssignmentNotSaved}${error.message}`); }
                showMessage(t.editEmployeeSaved, "success");
            }
            navigation.goBack();
        });
    };

    return (
        <View style={styles.container}>
            <AdminBackHeader
                title={isCreate ? t.createEmployeeTitle : t.editEmployeeTitle}
                navigation={navigation}
                actionIcon="checkmark"
                onAction={handleSave}
            />

            <ScrollView
                contentContainerStyle={styles.formContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* AVATAR */}
                <View style={styles.editAvatarWrapper}>
                    <EmployeeAvatar employee={person} size={120}/>

                    {/* TODO: zmiana zdjęcia (wymaga expo-image-picker) */}
                    <View style={styles.editAvatarBadge}>
                        <Ionicons name="person" size={11} color="#111111"/>
                    </View>
                </View>

                <Text style={styles.fieldLabel}>{isCreate ? t.employeeLookupHint : t.employeeAccountNote}</Text>

                {isCreate && (
                    <>
                        <Text style={styles.fieldLabel}>{t.employeeLookupEmail}</Text>
                        <View style={[styles.field, { flexDirection: "row", alignItems: "center" }]}>
                            <TextInput
                                value={lookupEmail}
                                onChangeText={text => {
                                    setLookupEmail(text);
                                    setAccount(null);
                                }}
                                onSubmitEditing={handleLookup}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                placeholder="username@gmail.com"
                                placeholderTextColor="#858585"
                                style={[styles.fieldText, { flex: 1 }]}
                            />
                            <TouchableOpacity activeOpacity={0.7} onPress={handleLookup} accessibilityRole="button">
                                <Text style={{ color: "#5657C4", paddingHorizontal: 12 }}>{t.employeeLookupButton}</Text>
                            </TouchableOpacity>
                        </View>
                    </>
                )}

                <Text style={styles.fieldLabel}>{t.firstName}</Text>
                <View style={styles.field}>
                    <TextInput editable={false} value={person.first_name ?? ""} style={styles.fieldText}/>
                </View>

                <Text style={styles.fieldLabel}>{t.lastName}</Text>
                <View style={styles.field}>
                    <TextInput editable={false} value={person.last_name ?? ""} style={styles.fieldText}/>
                </View>

                {!isCreate && (
                    <>
                        <Text style={styles.fieldLabel}>{t.editEmployeeEmail}</Text>
                        <View style={styles.field}>
                            <TextInput editable={false} value={employee.email ?? ""} style={styles.fieldText}/>
                        </View>
                    </>
                )}

                <Text style={styles.fieldLabel}>{t.adminRoom}</Text>
                <View style={styles.field}><TextInput value={room ?? ""} onChangeText={setRoom} maxLength={50} style={styles.fieldText} /></View>

                {/* SERVICES */}
                <Text style={styles.fieldLabel}>{t.employeeServices}</Text>
                <AdminSelect
                    value={null}
                    options={serviceOptions}
                    placeholder={t.chooseServices}
                    disabled={serviceOptions.length === 0}
                    onChange={id => setServiceIds(current => [...current, id])}
                />

                {selectedServices.map(service => (
                    <View key={service.id} style={styles.editServiceCard}>
                        <View style={styles.editServiceTop}>
                            <Text style={styles.serviceName}>{service.name}</Text>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                hitSlop={10}
                                onPress={() => setServiceIds(current => current.filter(id => id !== service.id))}
                            >
                                <Ionicons name="close" size={22} color="#111111"/>
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.duration}>{service.standard_duration} {t.min}</Text>

                        {!!service.description && (
                            <Text style={styles.serviceDescription}>{service.description}</Text>
                        )}
                    </View>
                ))}

                {/* WORKING HOURS */}
                <Text style={[styles.fieldLabel, styles.editHoursTitle]}>{t.workingHoursTitle}</Text>

                {/* Dziedziczenie jest jawne, zamiast przypadkowo wynikać z wyczyszczenia formularza. */}
                <Text style={styles.fieldLabel}>{t.employeeInheritHours}</Text>
                <Switch value={inheritHours} onValueChange={value => {
                    setInheritHours(value);
                    if (!value && !intervals.length) setIntervals(normalizeIntervals(panel.institution.working_hours));
                }} />
                {!inheritHours && <WorkingIntervalsEditor value={intervals} onChange={setIntervals} />}
            </ScrollView>
        </View>
    );
}

export default withAdminPanel(AdminEditEmployeeScreen);
