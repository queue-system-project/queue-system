import WorkingIntervalsEditor from "../../components/admin/WorkingIntervalsEditor";
import { normalizeIntervals, validateIntervals } from "../../utils/adminSchedule";
import * as adminApi from "../../api/admin/adminApi";
import { useAdminMutation } from "../../hooks/useAdminMutation";
// Ekran odczytuje dane wybranej instytucji z API, zamiast modyfikować makiety.
import { withAdminPanel } from "../../components/admin/withAdminPanel";
import React, { useState } from "react";
import { Image, ScrollView, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import AdminSelect from "../../components/admin/AdminSelect";
import InstitutionMap from "../../components/InstitutionMap/InstitutionMap";

import { useLanguage } from "../../context/LanguageContext";
import { useMessage } from "../../context/MessageContext";
import {
    isValidEmail,
} from "../../constants/admin/adminFormOptions";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

// Specjalna wartość w polach godzin; ustawienie jej ustawia oba pola dnia.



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
    const [intervals, setIntervals] = useState(() => normalizeIntervals(institution.working_hours ?? []));
    const [calendarEnabled, setCalendarEnabled] = useState(institution.schedule.enabled);
    const [location, setLocation] = useState(
        institution.latitude != null && institution.longitude != null
            ? { latitude: institution.latitude, longitude: institution.longitude }
            : null
    );

    const categoryOptions = panel.categories.map(item => ({ value: item.id, label: item.name }));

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

        try { validateIntervals(intervals); } catch (error) { showMessage(error.message, "error"); return; }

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
            await adminApi.saveSchedule(institution.id, { ...institution.schedule, enabled: calendarEnabled, intervals,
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

                {/* Włączenie kalendarza powoduje kontrolę terminów przez backend. */}
                <Text style={styles.fieldLabel}>Uwzględniaj grafik i dni wolne</Text>
                <Switch value={calendarEnabled} onValueChange={setCalendarEnabled} />
                <WorkingIntervalsEditor value={intervals} onChange={setIntervals} />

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
