import * as adminApi from "../../api/admin/adminApi";
import { useAdminMutation } from "../../hooks/useAdminMutation";
// Ekran odczytuje dane wybranej instytucji z API, zamiast modyfikować makiety.
import { withAdminPanel } from "../../components/admin/withAdminPanel";
import React, { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import AdminSelect from "../../components/admin/AdminSelect";

import { useLanguage } from "../../context/LanguageContext";
import { useMessage } from "../../context/MessageContext";
import {
    OFFSET_OPTIONS,
    RESPONSE_OPTIONS,
    TRIGGER_OPTIONS,
} from "../../constants/admin/adminFormOptions";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

const TITLE_KEYS = {
    arrivalConfirmation: "offerArrivalConfirmation",
    spotAvailable: "offerSpotAvailable",
    lastChance: "offerLastChance",
};

const formatOffset = (minutes, t) => (minutes === 0 ? t.offerNow : `+ ${minutes} ${t.min}`);

function AdminOfferSettingsScreen({ panel, navigation, route }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();

    const offerKey = route?.params?.offerKey ?? "arrivalConfirmation";
    // Czas odpowiedzi jest wspólny; last-minute nie ma konfigurowalnego przesunięcia.
    const settings = { trigger_minutes: panel.settings.confirmation_time_minutes,
        response_minutes: panel.settings.client_response_minutes,
        offsets: offerKey === "lastChance" ? [0] : [5, 10, 15].filter(value => panel.settings[`urgent_offer_${value}_enabled`]) };
    const hasTrigger = offerKey === "arrivalConfirmation";

    const [triggerMinutes, setTriggerMinutes] = useState(settings.trigger_minutes ?? 20);
    const [offsets, setOffsets] = useState(settings.offsets ?? []);
    const [responseMinutes, setResponseMinutes] = useState(settings.response_minutes ?? 2);

    const triggerOptions = TRIGGER_OPTIONS.map(value => ({
        value,
        label: `${value} ${t.offerMinBefore}`,
    }));

    const offsetOptions = [0, ...OFFSET_OPTIONS]
        .filter(value => !offsets.includes(value))
        .map(value => ({ value, label: formatOffset(value, t) }));

    const responseOptions = RESPONSE_OPTIONS.map(value => ({ value, label: `${value}:00` }));

    const handleSave = () => mutate(async () => {
        // Dawne kontrolki pozostają widoczne, lecz nie zapisują nieistniejących ustawień.
        if (offerKey === "lastChance" && (offsets.length !== 1 || offsets[0] !== 0)) throw new Error("Last-minute nie ma konfigurowalnych przesunięć. Pozostaw opcję teraz.");
        if (offerKey === "spotAvailable" && offsets.includes(0)) throw new Error("Oferty urgent obsługują przesunięcia 5, 10 i 15 minut.");
        const updated = { ...panel.settings, client_response_minutes: responseMinutes };
        if (hasTrigger) updated.confirmation_time_minutes = triggerMinutes;
        if (offerKey === "spotAvailable") [5, 10, 15].forEach(value => {
            updated[`urgent_offer_${value}_enabled`] = offsets.includes(value);
        });
        // Wysyłamy wyłącznie pola kontraktu, bez metadanych odpowiedzi GET.
        const keys = ["confirmation_time_minutes", "client_response_minutes", "urgent_offer_5_enabled", "urgent_offer_10_enabled", "urgent_offer_15_enabled"];
        await adminApi.saveSettings(panel.institution.id, Object.fromEntries(keys.map(key => [key, updated[key]])));
        showMessage(t.offerSaved, "success");
        navigation.goBack();
    });

    return (
        <View style={styles.container}>
            <AdminBackHeader title={t[TITLE_KEYS[offerKey]]} navigation={navigation}/>

            <ScrollView
                contentContainerStyle={styles.formContent}
                showsVerticalScrollIndicator={false}
            >
                {hasTrigger ? (
                    <View style={styles.inlineFieldRow}>
                        <Text style={styles.inlineFieldLabel}>{t.offerTriggerTime}</Text>
                        <AdminSelect
                            compact
                            value={triggerMinutes}
                            options={triggerOptions}
                            onChange={setTriggerMinutes}
                        />
                    </View>
                ) : (
                    <>
                        <View style={styles.inlineFieldRow}>
                            <Text style={styles.inlineFieldLabel}>{t.offerTimeOffset}</Text>
                            <AdminSelect
                                compact
                                value={null}
                                options={offsetOptions}
                                placeholder={t.offerChooseValue}
                                disabled={offsetOptions.length === 0}
                                onChange={value =>
                                    setOffsets(current => [...current, value].sort((a, b) => a - b))
                                }
                            />
                        </View>

                        <View style={styles.offsetChips}>
                            {offsets.map(value => (
                                <View key={value} style={styles.offsetChip}>
                                    <Text style={styles.offsetChipText}>{formatOffset(value, t)}</Text>

                                    <TouchableOpacity
                                        style={styles.offsetChipRemove}
                                        activeOpacity={0.8}
                                        hitSlop={6}
                                        onPress={() => setOffsets(current => current.filter(item => item !== value))}
                                    >
                                        <Ionicons name="close" size={12} color="#FFFFFF"/>
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </View>
                    </>
                )}

                <View style={styles.inlineFieldRow}>
                    <Text style={styles.inlineFieldLabel}>{t.offerResponseTime}</Text>
                    <AdminSelect
                        compact
                        value={responseMinutes}
                        options={responseOptions}
                        onChange={setResponseMinutes}
                    />
                </View>

                <View style={styles.formSpacer}/>

                <TouchableOpacity style={styles.primaryButton} activeOpacity={0.85} onPress={handleSave}>
                    <Text style={styles.primaryButtonText}>{t.adminSave}</Text>
                </TouchableOpacity>
            </ScrollView>
        </View>
    );
}

export default withAdminPanel(AdminOfferSettingsScreen);
