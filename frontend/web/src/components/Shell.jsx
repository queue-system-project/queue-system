import React, { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { C } from "../theme";
import { go } from "../router";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { getNotifications, markNotificationRead } from "../../../client/src/api/notifications/notificationsApi";
import { formatDate, formatDay, formatTime, fullName } from "../utils/format";
import { Avatar, ErrorText, Icon, Link, Logo, Row, T, useNarrow } from "./ui";

const NAV = [
    { path: "home", label: "homeTitle", icon: "home", sections: ["home"] },
    { path: "institution", label: "navInstitution", icon: "briefcase", sections: ["institution", "service"] },
    { path: "queues", label: "navQueues", icon: "chevrons-right", sections: ["queues", "appointment"] },
    { path: "employees", label: "navEmployees", icon: "users", sections: ["employees", "employee"] },
    { path: "settings", label: "navSettings", icon: "settings", sections: ["settings"] },
];

function NavItem({ label, icon, active, compact, role = "link", onPress }) {
    const color = active ? C.purple : C.white;
    return (
        <Pressable role={role} aria-label={label} aria-current={active ? "page" : undefined} onPress={onPress}
            style={({ hovered }) => [s.nav, compact && s.navCompact, active ? { backgroundColor: C.white } : hovered && { backgroundColor: "rgba(255,255,255,0.14)" }]}>
            <Icon name={icon} size={20} color={color}/>
            {!compact && <T size={15} weight={active ? "SemiBold" : "Medium"} color={color}>{label}</T>}
        </Pressable>
    );
}

function Notifications() {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const [rows, setRows] = useState([]);
    const [error, setError] = useState(null);

    useEffect(() => {
        let active = true;
        getNotifications()
            .then(data => { if (active) { setRows(data); setError(null); } })
            .catch(e => { if (active) setError(e.message); });
        return () => { active = false; };
    }, [open]);

    const read = async row => {
        if (row.is_read) return;
        try {
            await markNotificationRead(row.id);
            setRows(current => current.map(item => (item.id === row.id ? { ...item, is_read: true } : item)));
        } catch (e) { setError(e.message); }
    };

    return (
        <View>
            <Pressable role="button" aria-label={t.webNotifications} aria-expanded={open} onPress={() => setOpen(!open)} style={s.bell}>
                <Icon name="bell" size={20}/>
                {rows.some(row => !row.is_read) && <View style={s.dot}/>}
            </Pressable>
            {open && (
                <View style={s.popover}>
                    <T size={20} weight="SemiBold">{t.webNotifications}</T>
                    <ErrorText>{error}</ErrorText>
                    {!rows.length && !error && <T color={C.muted}>{t.webNoNotifications}</T>}
                    <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 10 }}>
                        {rows.map(row => {
                            const color = row.is_read ? C.black : C.white;
                            return (
                                <Pressable key={row.id} role="button" onPress={() => read(row)} style={[s.note, { backgroundColor: row.is_read ? C.lavender : C.purple }]}>
                                    <T weight="SemiBold" color={color}>{row.title}</T>
                                    <T size={13} color={color} style={{ lineHeight: 19 }}>{row.message}</T>
                                    <T size={12} color={color}>{formatDate(row.created_at, t)}, {formatTime(row.created_at, t)}</T>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>
            )}
        </View>
    );
}

export default function Shell({ panel, section, path, error, children }) {
    const { t } = useLanguage();
    const { user, signOut } = useAuth();
    const compact = useNarrow();
    const { institution, dashboard } = panel;
    return (
        <View style={s.page}>
            <View role="navigation" style={[s.sidebar, compact && { width: 76, paddingHorizontal: 12 }]}>
                <View style={{ paddingHorizontal: compact ? 0 : 16, paddingBottom: 28, alignItems: compact ? "center" : "flex-start" }}><Logo light size={compact ? 18 : 30}/></View>
                {NAV.map(item => <NavItem key={item.path} compact={compact} label={t[item.label]} icon={item.icon} active={item.sections.includes(section)} onPress={() => go(item.path)}/>)}
                <View style={{ flex: 1 }}/>
                <NavItem compact={compact} role="button" label={t.logout} icon="log-out" onPress={signOut}/>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
                <View role="banner" style={s.top}>
                    {!!institution.photo_url && <Image source={{ uri: institution.photo_url }} style={s.photo} alt=""/>}
                    <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                        <T weight="SemiBold" numberOfLines={1}>{institution.name}</T>
                        <T size={12} color={C.muted} numberOfLines={1}>{institution.address}</T>
                    </View>
                    {!compact && <Row style={s.date}><Icon name="calendar" size={16} color={C.purple}/><T size={13} weight="Medium" color={C.purple}>{formatDay(dashboard.date, t)}</T></Row>}
                    <Notifications/>
                    <Row style={{ gap: 10 }}>
                        <Avatar person={user}/>
                        {!compact && <View style={{ gap: 2 }}><T size={13} weight="SemiBold">{fullName(user)}</T><T size={12} color={C.muted}>{t.webAdministrator}</T></View>}
                    </Row>
                </View>
                <ScrollView key={path} role="main" contentContainerStyle={s.content}>
                    <ErrorText>{error}</ErrorText>
                    {children}
                </ScrollView>
            </View>
        </View>
    );
}

export function PageHeader({ title, sub, back, backPath, children }) {
    return (
        <View style={s.header}>
            <View style={{ gap: 4 }}>
                {back && <Link icon="chevron-left" title={back} onPress={() => go(backPath)}/>}
                <T role="heading" aria-level={1} size={28} weight="SemiBold">{title}</T>
                {sub && <T color={C.muted}>{sub}</T>}
            </View>
            <Row style={{ flexWrap: "wrap" }}>{children}</Row>
        </View>
    );
}

const s = StyleSheet.create({
    page: { flex: 1, flexDirection: "row", height: "100vh", backgroundColor: C.grey },
    sidebar: { width: 248, backgroundColor: C.purple, paddingTop: 32, paddingBottom: 24, paddingHorizontal: 16, gap: 8 },
    nav: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, borderRadius: 24 },
    navCompact: { justifyContent: "center", paddingHorizontal: 0 },
    top: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 32, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.border, zIndex: 10 },
    photo: { width: 40, height: 40, borderRadius: 20 },
    date: { backgroundColor: C.tint, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 18, gap: 8 },
    bell: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" },
    dot: { position: "absolute", top: 9, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: C.danger, borderWidth: 2, borderColor: C.white },
    popover: { position: "absolute", top: 54, right: 0, width: 400, maxWidth: "80vw", padding: 24, gap: 14, borderRadius: 20, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, boxShadow: "0 8px 32px rgba(0,0,0,0.15)" },
    note: { padding: 16, gap: 4, borderRadius: 16 },
    content: { padding: 32, gap: 24, width: "100%", maxWidth: 1800 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" },
});
