import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useFonts } from "expo-font";
import { Feather } from "@expo/vector-icons";

// Kontekst, komponenty i ekran logowania są wspólne z panelem administratora (../web).
import { LanguageProvider, useLanguage } from "../web/src/context/LanguageContext";
import { MessageProvider } from "../web/src/context/MessageContext";
import { AuthProvider, useAuth } from "../web/src/context/AuthContext";
import { useRoute } from "../web/src/router";
import { C } from "../web/src/theme";
import { Button, Card, ErrorText, T } from "../web/src/components/ui";
import Shell from "../web/src/components/Shell";
import AuthScreen from "../web/src/screens/AuthScreen";
import { authorizedRequest } from "../client/src/api/authorizedRequest";
import { loadEmployeePanel, refreshEmployeeQueue, resetEmployeePanel, useEmployeePanel } from "../client/src/store/employeePanelStore";
import { toDateKey } from "../client/src/utils/employee/shift";
import { employeeWebTranslations } from "./src/translations/employeeWebTranslations";
import HomeScreen from "./src/screens/HomeScreen";
import QueueScreen, { ClientScreen } from "./src/screens/QueueScreen";
import AppointmentScreen from "./src/screens/AppointmentScreen";
import { InstitutionScreen, ProfileScreen, StatisticScreen } from "./src/screens/InfoScreens";
import SettingsScreen from "./src/screens/SettingsScreen";

const NAV = [
    { path: "home", label: "homeTitle", icon: "home", sections: ["home"] },
    { path: "queue", label: "navQueue", icon: "chevrons-right", sections: ["queue", "client"] },
    { path: "appointment", label: "navAppointment", icon: "clipboard", sections: ["appointment"] },
    { path: "statistic", label: "empNavStatistic", icon: "bar-chart-2", sections: ["statistic"] },
    { path: "institution", label: "navInstitution", icon: "briefcase", sections: ["institution"] },
    { path: "profile", label: "empNavProfile", icon: "user", sections: ["profile"] },
    { path: "settings", label: "navSettings", icon: "settings", sections: ["settings"] },
];

const Centered = ({ children }) => (
    <View style={{ flex: 1, minHeight: "100vh", alignItems: "center", justifyContent: "center", backgroundColor: C.grey, padding: 24 }}>{children}</View>
);
const Loading = () => <Centered><ActivityIndicator color={C.purple} size="large"/></Centered>;

// Dane instytucji (publiczne endpointy): nagłówek, mapa, usługi i godziny otwarcia.
function useInstitution(id, path) {
    const [institution, setInstitution] = useState(null);
    useEffect(() => {
        if (!id) return undefined;
        let active = true;
        Promise.all([authorizedRequest(`/api/institutions/${id}`), authorizedRequest(`/api/institutions/${id}/services`), authorizedRequest(`/api/institutions/${id}/schedule`)])
            .then(([row, services, schedule]) => { if (active) setInstitution({ ...row, services, working_hours: schedule.intervals }); })
            .catch(error => console.warn("Nie udało się wczytać instytucji", error.message));
        return () => { active = false; };
    }, [id, path]);
    return institution?.id === id ? institution : null;
}

function Page({ panel, institution, user, route: [section, id] }) {
    const props = { panel, institution, user };
    if (section === "queue") return <QueueScreen {...props}/>;
    if (section === "client") return <ClientScreen key={id} {...props} id={id}/>;
    if (section === "appointment") return <AppointmentScreen {...props}/>;
    if (section === "statistic") return <StatisticScreen {...props}/>;
    if (section === "institution") return institution ? <InstitutionScreen {...props}/> : <ActivityIndicator color={C.purple}/>;
    if (section === "profile") return <ProfileScreen {...props}/>;
    if (section === "settings") return <SettingsScreen tab={id}/>;
    return <HomeScreen {...props}/>;
}

function Main() {
    const { user, loading, signOut } = useAuth();
    const { t, language } = useLanguage();
    const panel = useEmployeePanel(user);
    const route = useRoute();
    const path = route.join("/");
    const institution = useInstitution(panel.employee?.institution_id, path);
    const [refreshError, setRefreshError] = useState(null);

    useEffect(() => { document.documentElement.lang = language; document.title = "Qast Employee"; }, [language]);
    // Wejście na stronę odświeża kolejkę, tak jak otwarcie ekranu w aplikacji mobilnej.
    useEffect(() => {
        if (panel.status === "ready") refreshEmployeeQueue().then(() => setRefreshError(null)).catch(error => setRefreshError(error.message));
    }, [path, panel.status]);

    if (loading) return <Loading/>;
    if (!user) return <AuthScreen/>;
    if (!["employee", "admin"].includes(user.role) || panel.status === "not_employee") return (
        <Centered><Card title={t.notEmployeeTitle}><T>{t.notEmployeeText}</T><Button title={t.logout} onPress={signOut}/></Card></Centered>
    );
    if (["idle", "loading"].includes(panel.status)) return <Loading/>;
    if (panel.status !== "ready") return (
        <Centered>
            <Card title={panel.status === "choose_institution" ? t.selectInstitution : t.employeePanelLoadError} style={{ minWidth: 340 }}>
                <ErrorText>{panel.error}</ErrorText>
                {panel.memberships.map(row => <Button key={row.employee_id} title={row.institution_name} onPress={() => loadEmployeePanel(user, { force: true, membershipId: row.employee_id })}/>)}
                <Button kind="secondary" title={t.tryAgain} onPress={() => loadEmployeePanel(user, { force: true })}/>
                <Button kind="secondary" title={t.logout} onPress={signOut}/>
            </Card>
        </Centered>
    );
    return (
        <Shell nav={NAV} institution={institution ?? { name: panel.memberships.find(row => row.employee_id === panel.employee.id)?.institution_name }}
            date={toDateKey()} roleLabel={t.empRole} section={route[0] ?? "home"} path={path} error={panel.error ?? refreshError}>
            <Page panel={panel} institution={institution} user={user} route={route}/>
        </Shell>
    );
}

export default function App() {
    const [loaded, fontError] = useFonts({
        ...Feather.font,
        Capriola: require("../web/assets/fonts/Capriola-Regular.ttf"),
        "Montserrat-Regular": require("../web/assets/fonts/Montserrat-Regular.ttf"),
        "Montserrat-Medium": require("../web/assets/fonts/Montserrat-Medium.ttf"),
        "Montserrat-SemiBold": require("../web/assets/fonts/Montserrat-SemiBold.ttf"),
    });
    if (!loaded && !fontError) return <Loading/>;
    return (
        <LanguageProvider extra={employeeWebTranslations}>
            <MessageProvider><AuthProvider onReset={resetEmployeePanel}><Main/></AuthProvider></MessageProvider>
        </LanguageProvider>
    );
}
