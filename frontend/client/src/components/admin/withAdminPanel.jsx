import React, { useEffect } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { useAdminPanel, loadAdminPanel, refreshAdminPanel } from "../../store/adminPanelStore";

// Formularze montują się dopiero po odczycie API; pusty ekran nie otrzymuje fikcyjnych rekordów.
export function withAdminPanel(Screen) {
    return function AdminBoundary(props) {
        const { user, signOut } = useAuth();
        const { t } = useLanguage();
        const panel = useAdminPanel();
        const focused = useIsFocused();
        const [refreshError, setRefreshError] = React.useState(null);
        useEffect(() => { loadAdminPanel(user); }, [user]);
        useEffect(() => {
            if (focused && panel.status === "ready") refreshAdminPanel().then(() => setRefreshError(null)).catch(error => setRefreshError(error.message));
        }, [focused, panel.status]);
        if (panel.status !== "ready") return <View style={{ flex: 1, backgroundColor: "#161616", padding: 32, justifyContent: "center" }}>
            {["idle", "loading"].includes(panel.status) ? <ActivityIndicator /> : <>
                <Text style={{ color: "white" }}>{panel.error ?? (panel.status === "choose_institution" ? t.adminChooseInstitution : t.adminNoMembership)}</Text>
                {panel.memberships.map(row => <TouchableOpacity key={row.institution_id} onPress={() => loadAdminPanel(user, row.institution_id)}>
                    <Text style={{ color: "#AAAFFF", paddingVertical: 16 }}>{row.institution_name}</Text>
                </TouchableOpacity>)}
                <TouchableOpacity onPress={() => loadAdminPanel(user)}><Text style={{ color: "white", padding: 16 }}>{t.adminRetry}</Text></TouchableOpacity>
                <TouchableOpacity onPress={signOut}><Text style={{ color: "white", padding: 16 }}>{t.adminLogOut}</Text></TouchableOpacity>
            </>}
        </View>;
        return <View style={{ flex: 1 }}>{(panel.error || refreshError) && <Text style={{ color: "#F88", backgroundColor: "#161616", padding: 12 }}>{panel.error ?? refreshError}</Text>}<Screen {...props} panel={panel} /></View>;
    };
}
