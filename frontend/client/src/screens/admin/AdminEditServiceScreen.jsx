import * as adminApi from "../../api/admin/adminApi";
import { useAdminMutation } from "../../hooks/useAdminMutation";
// Ekran odczytuje dane wybranej instytucji z API, zamiast modyfikować makiety.
import { withAdminPanel } from "../../components/admin/withAdminPanel";
import React, { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import AdminSelect from "../../components/admin/AdminSelect";

import { useLanguage } from "../../context/LanguageContext";
import { useMessage } from "../../context/MessageContext";
import { DURATION_OPTIONS, MAX_QUEUE_OPTIONS } from "../../constants/admin/adminFormOptions";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

const EMPTY_SERVICE = {
    name: "",
    description: "",
    standard_duration: 15,
    max_queue_length: 20,
    spots: 0,
    queue: 0,
    delay: 0,
};

const toOptions = values => values.map(value => ({ value, label: String(value) }));

function AdminEditServiceScreen({ panel, navigation, route }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();

    // mode "create": ten sam formularz służy do tworzenia nowej usługi.
    const isCreate = route?.params?.mode === "create";
    const service = isCreate
        ? EMPTY_SERVICE
        : panel.services.find(row => row.id === route?.params?.service?.id) ?? route?.params?.service ?? {};

    const [maxQueueLength, setMaxQueueLength] = useState(service.max_queue_length ?? 10);
    const [duration, setDuration] = useState(service.standard_duration ?? 15);
    const [name, setName] = useState(service.name ?? "");
    const [description, setDescription] = useState(service.description ?? "");

    const handleSave = () => {
        if (!name.trim()) {
            showMessage(t.editServiceMissingName, "error");
            return;
        }

        const updated = {
            ...service,
            max_queue_length: maxQueueLength,
            standard_duration: duration,
            name: name.trim(),
            description: description.trim(),
        };

        mutate(async () => {
            await adminApi.saveService(panel.institution.id, isCreate ? null : service.id, updated);
            showMessage(isCreate ? t.createServiceSaved : t.editServiceSaved, "success");
            navigation.goBack();
        });
    };

    return (
        <View style={styles.container}>
            <AdminBackHeader
                title={isCreate ? t.createServiceTitle : t.editServiceTitle}
                navigation={navigation}
                actionIcon="checkmark"
                onAction={handleSave}
            />

            <ScrollView
                contentContainerStyle={styles.formContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.inlineFieldRow}>
                    <Text style={styles.inlineFieldLabel}>{t.maxQueueLength}</Text>
                    <AdminSelect
                        compact
                        value={maxQueueLength}
                        options={toOptions(MAX_QUEUE_OPTIONS)}
                        onChange={setMaxQueueLength}
                    />
                </View>

                <View style={styles.inlineFieldRow}>
                    <Text style={styles.inlineFieldLabel}>{t.durationLabel}</Text>
                    <AdminSelect
                        compact
                        value={duration}
                        options={toOptions(DURATION_OPTIONS)}
                        onChange={setDuration}
                    />
                </View>

                <Text style={styles.fieldLabel}>{t.formName}</Text>
                <View style={styles.field}>
                    <TextInput
                        value={name}
                        onChangeText={setName}
                        placeholderTextColor="#858585"
                        style={styles.fieldText}
                    />
                </View>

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
            </ScrollView>
        </View>
    );
}

export default withAdminPanel(AdminEditServiceScreen);
