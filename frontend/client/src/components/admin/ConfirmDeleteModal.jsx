import React from "react";
import { Modal, Text, TouchableOpacity, View } from "react-native";

import { useLanguage } from "../../context/LanguageContext";
import { profileStyles as styles } from "../../styles/profile/profileStyle";

// Okienko potwierdzenia usunięcia (ten sam wygląd co usuwanie konta w profilu).
// cancelLabel: opcjonalny tekst przycisku rezygnacji (domyślnie "Anuluj").
export default function ConfirmDeleteModal({ visible, question, confirmLabel, cancelLabel, onCancel, onConfirm }) {
    const { t } = useLanguage();

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <Text style={styles.modalTitle}>{question}</Text>

                    <TouchableOpacity style={styles.modalCancelButton} activeOpacity={0.85} onPress={onCancel}>
                        <Text style={styles.modalCancelText}>{cancelLabel ?? t.cancel}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.modalDeleteButton} activeOpacity={0.85} onPress={onConfirm}>
                        <Text style={styles.modalDeleteText}>{confirmLabel}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}
