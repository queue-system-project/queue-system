// Zachowano układ formularza zespołu; walidacja chroni dane niewidoczne w uproszczonym widoku.
import { saveLegacyDays } from "../../utils/legacySchedule";
import * as adminApi from "../../api/admin/adminApi";
import { useAdminMutation } from "../../hooks/useAdminMutation";
// Ekran odczytuje dane wybranej instytucji z API, zamiast modyfikować makiety.
import { withAdminPanel } from "../../components/admin/withAdminPanel";
import React, { useState } from "react";
import { Image, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import AdminSelect from "../../components/admin/AdminSelect";
import InstitutionMap from "../../components/InstitutionMap/InstitutionMap";

import { useLanguage } from "../../context/LanguageContext";
import { useMessage } from "../../context/MessageContext";
import {
    DAYS, TIMES, isValidEmail,
} from "../../constants/admin/adminFormOptions";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

// Specjalna wartość w polach godzin; ustawienie jej ustawia oba pola dnia.
const CLOSED = "closed";

const buildDays = institution => {
    const hoursByDay = new Map(
        (institution.working_hours ?? []).map(item => [item.day_of_week, item])
    );

    return DAYS.map((_, index) => {
        const hours = hoursByDay.get(index);
        if (!hours) return { from: CLOSED, to: CLOSED };

        return { from: hours.start_time.slice(0, 5), to: hours.end_time.slice(0, 5) };
    });
};

function AdminEditInstitutionScreen({ panel, navigation, route }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();

    const institution = panel.institution;

    const [category, setCategory] = useState(institution.category_id ?? null);
    const [name, setName] = useState(institution.name ?? "");
    const [address, setAddress] = useState(institution.address ?? "");
    const [description, setDescription] = useState(institution.description ?? "");
    const [phone, setPhone] = useState(institution.phone ?? "");
    const [email, setEmail] = useState(institution.email ?? "");
    const [initialHours] = useState(() => institution.working_hours ?? []);
    const [days, setDays] = useState(() => buildDays(institution));
    const [location, setLocation] = useState(
        institution.latitude != null && institution.longitude != null
            ? { latitude: institution.latitude, longitude: institution.longitude }
            : null
    );

    const categoryOptions = panel.categories.map(item => ({ value: item.id, label: item.name }));

    const timeOptions = [
        ...TIMES.map(value => ({ value, label: value })),
        { value: CLOSED, label: t.closed },
    ];

    const updateDay = (index, field, value) => {
        setDays(current => current.map((day, dayIndex) => {
            if (dayIndex !== index) return day;

            if (value === CLOSED) return { from: CLOSED, to: CLOSED };

            // Otwarcie zamkniętego dnia: drugie pole dostaje domyślną godzinę.
            if (day.from === CLOSED || day.to === CLOSED) {
                return { from: "10:00", to: "17:00", [field]: value };
            }

            return { ...day, [field]: value };
        }));
    };

    // TODO: wybór punktu na mapie (np. wyszukanie adresu). Na razie przywraca
    // poprzednią lokalizację instytucji.
    const handleAddLocation = () => {
        if (institution.latitude == null || institution.longitude == null) return;
        setLocation({ latitude: institution.latitude, longitude: institution.longitude });
    };

    const handleSave = () => {
        if (!name.trim()) {
            showMessage(t.editInstitutionMissingName, "error");
            return;
        }

        if (email.trim() && !isValidEmail(email.trim())) {
            showMessage(t.invalidEmailAddress, "error");
            return;
        }

        let intervals;
        try { intervals = saveLegacyDays(initialHours, institution.working_hours, days, [CLOSED]); }
        catch (error) { showMessage(error.message, "error"); return; }

        const updated = {
            ...institution,
            category_id: category,
            name: name.trim(),
            address: address.trim(),
            description: description.trim(),
            phone: phone.trim(),
            email: email.trim(),
            latitude: location?.latitude ?? null,
            longitude: location?.longitude ?? null,
            working_hours: intervals,
        };

        mutate(async () => {
            // Najpierw grafik: konflikt z rezerwacją nie zmienia danych kontaktowych.
            // Święta i przełącznik kalendarza pozostają częścią pełnego zapisu grafiku.
            await adminApi.saveSchedule(institution.id, { ...institution.schedule, intervals,
                holidays: institution.schedule.holidays.map(({ holiday_date, description }) => ({ holiday_date, description })) });
            try { await adminApi.saveInstitution(institution.id, updated); }
            catch (error) { throw new Error(`Grafik zapisano, ale dane instytucji nie zostały zapisane: ${error.message}`); }
            showMessage(t.editInstitutionSaved, "success");
            navigation.goBack();
        });
    };

    const renderInput = (value, onChange, props = {}) => (
        <View style={styles.field}>
            <TextInput
                value={value}
                onChangeText={onChange}
                placeholderTextColor="#858585"
                style={styles.fieldText}
                {...props}
            />
        </View>
    );

    return (
        <View style={styles.container}>
            <AdminBackHeader
                title={t.editInstitutionTitle}
                navigation={navigation}
                actionIcon="checkmark"
                onAction={handleSave}
            />

            <ScrollView
                contentContainerStyle={styles.formContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {/* PHOTO */}
                <View style={styles.editAvatarWrapper}>
                    {institution.photo_url ? (
                        <Image source={{ uri: institution.photo_url }} style={styles.editInstitutionPhoto}/>
                    ) : (
                        <View style={[styles.editInstitutionPhoto, styles.editInstitutionPhotoEmpty]}>
                            <MaterialCommunityIcons name="office-building" size={44} color="#5657C4"/>
                        </View>
                    )}

                    {/* TODO: zmiana zdjęcia (wymaga expo-image-picker) */}
                    <View style={styles.editAvatarBadge}>
                        <Ionicons name="image" size={11} color="#111111"/>
                    </View>
                </View>

                <Text style={styles.fieldLabel}>{t.institutionCategory}</Text>
                <AdminSelect
                    value={category}
                    options={categoryOptions}
                    placeholder={t.chooseCategory}
                    onChange={setCategory}
                />

                <Text style={styles.fieldLabel}>{t.formName}</Text>
                {renderInput(name, setName)}

                <Text style={styles.fieldLabel}>{t.institutionLocation}</Text>
                {renderInput(address, setAddress)}

                <Text style={styles.fieldLabel}>{t.formDescription}</Text>
                <View style={styles.textAreaField}>
                    <TextInput
                        value={description}
                        onChangeText={setDescription}
                        multiline
                        placeholderTextColor="#858585"
                        style={styles.textAreaText}
                    />
                </View>

                <Text style={styles.fieldLabel}>{t.institutionPhone}</Text>
                {renderInput(phone, setPhone, { keyboardType: "phone-pad" })}

                <Text style={styles.fieldLabel}>{t.institutionEmail}</Text>
                {renderInput(email, setEmail, { keyboardType: "email-address", autoCapitalize: "none" })}

                {/* OPENING HOURS */}
                <Text style={[styles.fieldLabel, styles.editHoursTitle]}>{t.openingHours}</Text>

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

                {/* MAP LOCATION */}
                <Text style={[styles.fieldLabel, styles.editHoursTitle]}>{t.mapLocation}</Text>

                {location ? (
                    <View>
                        <InstitutionMap
                            institution={{ ...institution, ...location, name }}
                            styles={{ mapContainer: styles.editMapContainer, map: styles.editMap }}
                        />

                        <TouchableOpacity
                            style={styles.editMapRemove}
                            activeOpacity={0.8}
                            hitSlop={8}
                            onPress={() => setLocation(null)}
                        >
                            <Ionicons name="close" size={14} color="#FFFFFF"/>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <TouchableOpacity
                        style={styles.editMapEmpty}
                        activeOpacity={0.8}
                        onPress={handleAddLocation}
                    >
                        <MaterialCommunityIcons name="image-plus-outline" size={44} color="#111111"/>
                    </TouchableOpacity>
                )}
            </ScrollView>
        </View>
    );
}

export default withAdminPanel(AdminEditInstitutionScreen);
