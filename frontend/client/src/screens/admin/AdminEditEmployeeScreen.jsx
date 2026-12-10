// Zachowano układ formularza zespołu; walidacja chroni dane niewidoczne w uproszczonym widoku.
import { saveLegacyDays } from "../../utils/legacySchedule";
import * as adminApi from "../../api/admin/adminApi";
import { useAdminMutation } from "../../hooks/useAdminMutation";
// Ekran odczytuje dane wybranej instytucji z API, zamiast modyfikować makiety.
import { withAdminPanel } from "../../components/admin/withAdminPanel";
import React, { useState } from "react";
import { ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import AdminSelect from "../../components/admin/AdminSelect";
import EmployeeAvatar from "../../components/admin/EmployeeAvatar";

import { useLanguage } from "../../context/LanguageContext";
import { useMessage } from "../../context/MessageContext";
import { DAYS, TIMES, isValidEmail } from "../../constants/admin/adminFormOptions";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

// Specjalne wartości w polach godzin; ustawienie jednej ustawia oba pola dnia.
const HOLIDAY = "holiday";
const DAY_OFF = "dayOff";

const buildDays = employee => {
    const holidays = employee.holidays ?? [];
    const hoursByDay = new Map(
        (employee.working_hours ?? []).map(item => [item.day_of_week, item])
    );

    return DAYS.map((_, index) => {
        if (holidays.includes(index)) return { from: HOLIDAY, to: HOLIDAY };

        const hours = hoursByDay.get(index);
        if (!hours) return { from: DAY_OFF, to: DAY_OFF };

        return { from: hours.start_time.slice(0, 5), to: hours.end_time.slice(0, 5) };
    });
};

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

const isSpecial = value => value === HOLIDAY || value === DAY_OFF;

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
    // Wygląd starej formy pozostaje bez zmian; dziedziczony grafik pokazuje faktyczne godziny.
    const [initialHours] = useState(() => employee.inherits_institution ? panel.institution.working_hours : employee.working_hours ?? []);
    const [days, setDays] = useState(() => buildDays({ ...employee, working_hours: initialHours }));

    const roomOptions = [...new Set(panel.employees.map(item => item.room).filter(Boolean))]
        .sort()
        .map(value => ({ value, label: value }));

    const serviceOptions = panel.services
        .filter(service => !serviceIds.includes(service.id))
        .map(service => ({ value: service.id, label: service.name }));

    const selectedServices = panel.services.filter(service => serviceIds.includes(service.id));

    const timeOptions = [
        ...TIMES.map(value => ({ value, label: value })),
        { value: HOLIDAY, label: t.holiday },
        { value: DAY_OFF, label: t.dayOff },
    ];

    const updateDay = (index, field, value) => {
        setDays(current => current.map((day, dayIndex) => {
            if (dayIndex !== index) return day;

            if (isSpecial(value)) return { from: value, to: value };

            // Wyjście z urlopu/wolnego: drugie pole dostaje domyślną godzinę.
            if (isSpecial(day.from) || isSpecial(day.to)) {
                return { from: "10:00", to: "17:00", [field]: value };
            }

            return { ...day, [field]: value };
        }));
    };

    const handleSave = () => {
        if (!firstName.trim() || !lastName.trim()) {
            showMessage(t.editEmployeeMissingName, "error");
            return;
        }

        if (email.trim() && !isValidEmail(email.trim())) {
            showMessage(t.invalidEmailAddress, "error");
            return;
        }

        let intervals;
        try { intervals = saveLegacyDays(initialHours, (employee.inherits_institution ? panel.institution.working_hours : employee.working_hours ?? []), days, [DAY_OFF, HOLIDAY]); }
        catch (error) { showMessage(error.message, "error"); return; }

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
            // Zachowany formularz nie może pozornie zapisywać danych prywatnego konta.
            if (!isCreate && (firstName.trim() !== (employee.first_name ?? "") || lastName.trim() !== (employee.last_name ?? "") || email.trim() !== (employee.email ?? ""))) throw new Error("Dane konta zmienia jego właściciel w profilu. Administrator edytuje przypisanie, usługi i grafik.");
            if (isCreate) throw new Error("Dodawanie konta wymaga wyboru sposobu rejestracji lub zaproszenia.");
            if (!intervals.length && initialHours.length) throw new Error("Pusty grafik na serwerze oznacza dziedziczenie godzin instytucji, nie całkowitą niedostępność pracownika. Nie zapisano tej zmiany.");
            const scheduleChanged = JSON.stringify(intervals) !== JSON.stringify(initialHours.map(({ day_of_week, start_time, end_time }) => ({ day_of_week, start_time, end_time })));
            if (scheduleChanged) await adminApi.saveEmployeeHours(employee.id, intervals);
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

                <Text style={styles.fieldLabel}>{t.firstName}</Text>
                <View style={styles.field}>
                    <TextInput
                        value={firstName}
                        onChangeText={setFirstName}
                        placeholderTextColor="#858585"
                        style={styles.fieldText}
                    />
                </View>

                <Text style={styles.fieldLabel}>{t.lastName}</Text>
                <View style={styles.field}>
                    <TextInput
                        value={lastName}
                        onChangeText={setLastName}
                        placeholderTextColor="#858585"
                        style={styles.fieldText}
                    />
                </View>

                <Text style={styles.fieldLabel}>{t.editEmployeeEmail}</Text>
                <View style={styles.field}>
                    <TextInput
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
                <AdminSelect
                    value={room}
                    options={roomOptions}
                    placeholder={t.chooseRoom}
                    onChange={setRoom}
                />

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

                {days.map((day, index) => (
                    <View key={DAYS[index]}>
                        <Text style={styles.editDayLabel}>{t[DAYS[index]]}</Text>

                        <View style={styles.editHoursRow}>
                            <View style={styles.editHoursCell}>
                                <AdminSelect
                                    value={day.from}
                                    options={timeOptions}
                                    onChange={value => updateDay(index, "from", value)}
                                />
                            </View>

                            <View style={styles.editHoursCell}>
                                <AdminSelect
                                    value={day.to}
                                    options={timeOptions}
                                    onChange={value => updateDay(index, "to", value)}
                                />
                            </View>
                        </View>
                    </View>
                ))}
            </ScrollView>
        </View>
    );
}

export default withAdminPanel(AdminEditEmployeeScreen);
