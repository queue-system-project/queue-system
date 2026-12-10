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
    adminOffersMock,
} from "../../constants/admin/adminOffersMock";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

const TITLE_KEYS = {
    arrivalConfirmation: "offerArrivalConfirmation",
    spotAvailable: "offerSpotAvailable",
    lastChance: "offerLastChance",
};

const formatOffset = (minutes, t) => (minutes === 0 ? t.offerNow : `+ ${minutes} ${t.min}`);

export default function AdminOfferSettingsScreen({ navigation, route }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();

    const offerKey = route?.params?.offerKey ?? "arrivalConfirmation";
    // TODO: podmienić na ustawienia z API (GET /api/institutions/{id}/settings).
    const settings = adminOffersMock[offerKey];
    const hasTrigger = offerKey === "arrivalConfirmation";

    const [triggerMinutes, setTriggerMinutes] = useState(settings.trigger_minutes ?? 20);
    const [offsets, setOffsets] = useState(settings.offsets ?? []);
    const [responseMinutes, setResponseMinutes] = useState(settings.response_minutes ?? 2);

    const triggerOptions = TRIGGER_OPTIONS.map(value => ({
        value,
        label: `${value} ${t.offerMinBefore}`,
    }));

    const offsetOptions = OFFSET_OPTIONS
        .filter(value => !offsets.includes(value))
        .map(value => ({ value, label: formatOffset(value, t) }));

    const responseOptions = RESPONSE_OPTIONS.map(value => ({ value, label: `${value}:00` }));

    const handleSave = () => {
        if (!hasTrigger && offsets.length === 0) {
            showMessage(t.offerMissingOffset, "error");
            return;
        }

        const updated = hasTrigger
            ? { trigger_minutes: triggerMinutes, response_minutes: responseMinutes }
            : { offsets, response_minutes: responseMinutes };

        // TODO: zapisać przez API (PUT /api/institutions/{id}/settings). Do tego czasu
        // aktualizujemy mock, żeby ustawienia zostały po ponownym wejściu na ekran.
        adminOffersMock[offerKey] = updated;

        showMessage(t.offerSaved, "success");
        navigation.goBack();
    };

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
