import React, { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";

import AdminBackHeader from "../../components/admin/AdminBackHeader";
import AdminSelect from "../../components/admin/AdminSelect";

import { useLanguage } from "../../context/LanguageContext";
import { useMessage } from "../../context/MessageContext";
import { adminServicesMock } from "../../constants/admin/adminInstitutionMock";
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

export default function AdminEditServiceScreen({ navigation, route }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();

    // TODO: podmienić na dane usługi z API.
    // mode "create": ten sam formularz służy do tworzenia nowej usługi.
    const isCreate = route?.params?.mode === "create";
    const service = isCreate
        ? EMPTY_SERVICE
        : route?.params?.service ?? adminServicesMock[0];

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

        if (isCreate) {
            // TODO: utworzyć usługę przez API (POST /api/services). Do tego czasu
            // dopisujemy ją do mocka, żeby pojawiła się na liście usług.
            const nextId = Math.max(0, ...adminServicesMock.map(item => item.id)) + 1;
            adminServicesMock.push({ ...updated, id: nextId, spots: maxQueueLength });

            showMessage(t.createServiceSaved, "success");
            navigation.goBack();
            return;
        }

        // TODO: zapisać przez API (PUT /api/services/{id}). Do tego czasu aktualizujemy mock,
        // żeby zmiana była widoczna też na liście usług.
        const mock = adminServicesMock.find(item => item.id === service.id);
        if (mock) Object.assign(mock, updated);

        showMessage(t.editServiceSaved, "success");
        navigation.popTo("AdminServiceDetails", { service: updated });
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
