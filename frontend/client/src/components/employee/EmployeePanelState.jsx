import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";

import { useLanguage } from "../../context/LanguageContext";
import { loadEmployeePanel } from "../../store/employeePanelStore";
import { employeePanelStyles as styles } from "../../styles/employee/employeePanelStyle";

// Stan panelu, zanim dane pracownika są dostępne: ładowanie, błąd albo konto bez rekordu pracownika.
export default function EmployeePanelState({ panel, user }) {
    const { t } = useLanguage();

    // Przy wielu przypisaniach użytkownik jawnie wybiera instytucję.
    if (panel.status === "choose_institution") return <View style={styles.emptyBox}>
        <Text style={styles.emptyTitle}>{t.selectInstitution}</Text>
        {panel.memberships.map(row => <TouchableOpacity key={row.employee_id} style={styles.primaryButton}
            onPress={() => loadEmployeePanel(user, { force: true, membershipId: row.employee_id })}>
            <Text style={styles.primaryButtonText}>{row.institution_name}</Text>
        </TouchableOpacity>)}
    </View>;

    if (panel.status === "error" || panel.status === "not_employee") {
        const notEmployee = panel.status === "not_employee";

        return (
            <View style={[styles.emptyBox, styles.emptyBoxCentered, { flex: 1 }]}>
                <Text style={styles.emptyTitle}>
                    {notEmployee ? t.notEmployeeTitle : t.employeePanelLoadError}
                </Text>
                <Text style={styles.emptyText}>
                    {notEmployee ? t.notEmployeeText : panel.error}
                </Text>

                <TouchableOpacity
                    style={styles.primaryButton}
                    activeOpacity={0.85}
                    onPress={() => loadEmployeePanel(user, { force: true })}
                >
                    <Text style={styles.primaryButtonText}>{t.tryAgain}</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={[styles.emptyBox, styles.emptyBoxCentered, { flex: 1 }]}>
            <ActivityIndicator size="large" color="#5657C4"/>
        </View>
    );
}
