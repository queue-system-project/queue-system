import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useFonts } from "expo-font";
import { Feather } from "@expo/vector-icons";

import { LanguageProvider, useLanguage } from "./src/context/LanguageContext";
import { MessageProvider } from "./src/context/MessageContext";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { loadAdminPanel, refreshAdminPanel, useAdminPanel } from "../client/src/store/adminPanelStore";
import { useRoute } from "./src/router";
import { C } from "./src/theme";
import { Button, Card, ErrorText, T } from "./src/components/ui";
import Shell from "./src/components/Shell";
import AuthScreen from "./src/screens/AuthScreen";
import HomeScreen from "./src/screens/HomeScreen";
import QueuesScreen, { AppointmentScreen } from "./src/screens/QueuesScreen";
import InstitutionScreen, { EditInstitutionScreen, ServiceScreen } from "./src/screens/InstitutionScreen";
import EmployeesScreen, { EditEmployeeScreen, EmployeeScreen, StatisticScreen } from "./src/screens/EmployeesScreen";
import SettingsScreen from "./src/screens/SettingsScreen";

const Centered = ({ children }) => (
    <View style={{ flex: 1, minHeight: "100vh", alignItems: "center", justifyContent: "center", backgroundColor: C.grey, padding: 24 }}>{children}</View>
);
const Loading = () => <Centered><ActivityIndicator color={C.purple} size="large"/></Centered>;

// key montuje formularz na nowo, gdy adres wskazuje inny rekord.
function Page({ panel, route: [section, id, action] }) {
    if (section === "queues") return <QueuesScreen panel={panel} id={id}/>;
    if (section === "appointment") return <AppointmentScreen key={id} panel={panel} id={id}/>;
    if (section === "institution") return id === "edit" ? <EditInstitutionScreen panel={panel}/> : <InstitutionScreen panel={panel} creating={id === "new"}/>;
    if (section === "service") return <ServiceScreen key={id} panel={panel} id={id}/>;
    if (section === "employees") return <EmployeesScreen panel={panel} creating={id === "new"}/>;
    if (section === "employee") {
        const Screen = action === "edit" ? EditEmployeeScreen : action === "statistic" ? StatisticScreen : EmployeeScreen;
        return <Screen key={id} panel={panel} id={id}/>;
    }
    if (section === "settings") return <SettingsScreen panel={panel} tab={id}/>;
    return <HomeScreen panel={panel}/>;
}

function Main() {
    const { user, loading, signOut } = useAuth();
    const { t, language } = useLanguage();
    const panel = useAdminPanel();
    const route = useRoute();
    const path = route.join("/");
    const [refreshError, setRefreshError] = useState(null);

    useEffect(() => { document.documentElement.lang = language; }, [language]);
    useEffect(() => { loadAdminPanel(user); }, [user]);
    // Wejście na stronę odświeża dane, tak jak otwarcie ekranu w aplikacji mobilnej.
    useEffect(() => {
        if (panel.status === "ready") refreshAdminPanel().then(() => setRefreshError(null)).catch(error => setRefreshError(error.message));
    }, [path, panel.status]);

    if (loading) return <Loading/>;
    if (!user) return <AuthScreen/>;
    if (user.role !== "admin") return (
        <Centered><Card title={t.webNotAdmin}><T>{t.webNotAdminText}</T><Button title={t.logout} onPress={signOut}/></Card></Centered>
    );
    if (["idle", "loading"].includes(panel.status)) return <Loading/>;
    if (panel.status !== "ready") return (
        <Centered>
            <Card title={panel.status === "error" ? null : panel.status === "choose_institution" ? t.adminChooseInstitution : t.adminNoMembership} style={{ minWidth: 340 }}>
                <ErrorText>{panel.error}</ErrorText>
                {panel.memberships.map(row => <Button key={row.institution_id} title={row.institution_name} onPress={() => loadAdminPanel(user, row.institution_id)}/>)}
                <Button kind="secondary" title={t.adminRetry} onPress={() => loadAdminPanel(user)}/>
                <Button kind="secondary" title={t.logout} onPress={signOut}/>
            </Card>
        </Centered>
    );
    return <Shell institution={panel.institution} date={panel.dashboard.date} roleLabel={t.webAdministrator} section={route[0] ?? "home"} path={path} error={panel.error ?? refreshError}><Page panel={panel} route={route}/></Shell>;
}

export default function App() {
    const [loaded, fontError] = useFonts({
        ...Feather.font,
        Capriola: require("./assets/fonts/Capriola-Regular.ttf"),
        "Montserrat-Regular": require("./assets/fonts/Montserrat-Regular.ttf"),
        "Montserrat-Medium": require("./assets/fonts/Montserrat-Medium.ttf"),
        "Montserrat-SemiBold": require("./assets/fonts/Montserrat-SemiBold.ttf"),
    });
    if (!loaded && !fontError) return <Loading/>;
    return <LanguageProvider><MessageProvider><AuthProvider><Main/></AuthProvider></MessageProvider></LanguageProvider>;
}
