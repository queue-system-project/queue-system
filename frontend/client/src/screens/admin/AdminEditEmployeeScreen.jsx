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

// Specjalne wartości w polach godzin; ustawienie jednej ustawia oba pola dnia.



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

    // mode "create": ten sam formularz służy do tworzenia nowego pracownika.
    const isCreate = route?.params?.mode === "create";
    const employee = isCreate
        ? EMPTY_EMPLOYEE
        : panel.employees.find(row => row.id === route?.params?.employee?.id) ?? route?.params?.employee ?? {};

    const [firstName, setFirstName] = useState(employee.first_name ?? "");
    const [lastName, setLastName] = useState(employee.last_name ?? "");
    const [email, setEmail] = useState(employee.email ?? "");
    const [room, setRoom] = useState(employee.room ?? null);
    const [serviceIds, setServiceIds] = useState(employee.service_ids ?? []);
    const [intervals, setIntervals] = useState(() => normalizeIntervals(employee.working_hours ?? []));
    const [inheritHours, setInheritHours] = useState(Boolean(employee.inherits_institution));

    const serviceOptions = panel.services
        .filter(service => !serviceIds.includes(service.id))
        .map(service => ({ value: service.id, label: service.name }));

    const selectedServices = panel.services.filter(service => serviceIds.includes(service.id));

    const handleSave = () => {
        if (!firstName.trim() || !lastName.trim()) {
            showMessage(t.editEmployeeMissingName, "error");
            return;
        }

        if (email.trim() && !isValidEmail(email.trim())) {
            showMessage(t.invalidEmailAddress, "error");
            return;
        }

        try { validateIntervals(intervals); } catch (error) { showMessage(error.message, "error"); return; }

        const updated = {
            ...employee,
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            email: email.trim(),
            room,
            service_ids: serviceIds,
            working_hours: intervals,

        };

        mutate(async () => {
            if (isCreate) throw new Error("Dodawanie konta wymaga wyboru sposobu rejestracji lub zaproszenia.");
            if (!inheritHours && !intervals.length) throw new Error("Dodaj przedział pracy albo wybierz dziedziczenie grafiku instytucji.");
            await adminApi.saveEmployeeHours(employee.id, inheritHours ? [] : intervals);
            try { await adminApi.saveEmployee(employee.id, updated); }
            catch (error) { throw new Error(`Grafik zapisano, ale przypisanie nie zostało zapisane: ${error.message}`); }
            showMessage(t.editEmployeeSaved, "success");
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
                    <EmployeeAvatar employee={employee} size={120}/>

                    {/* TODO: zmiana zdjęcia (wymaga expo-image-picker) */}
                    <View style={styles.editAvatarBadge}>
                        <Ionicons name="person" size={11} color="#111111"/>
                    </View>
                </View>

                <Text style={styles.fieldLabel}>Dane konta zmienia jego właściciel. Pusty grafik dziedziczy godziny instytucji.</Text>
                <Text style={styles.fieldLabel}>{t.firstName}</Text>
                <View style={styles.field}>
                    <TextInput
                        editable={isCreate}
                        value={firstName}
                        onChangeText={setFirstName}
                        placeholderTextColor="#858585"
                        style={styles.fieldText}
                    />
                </View>

                <Text style={styles.fieldLabel}>{t.lastName}</Text>
                <View style={styles.field}>
                    <TextInput
                        editable={isCreate}
                        value={lastName}
                        onChangeText={setLastName}
                        placeholderTextColor="#858585"
                        style={styles.fieldText}
                    />
                </View>

                <Text style={styles.fieldLabel}>{t.editEmployeeEmail}</Text>
                <View style={styles.field}>
                    <TextInput
                        editable={isCreate}
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        placeholder="username@gmail.com"
                        placeholderTextColor="#858585"
                        style={styles.fieldText}
                    />
                </View>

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
                <Text style={styles.fieldLabel}>Dziedzicz godziny instytucji</Text>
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
