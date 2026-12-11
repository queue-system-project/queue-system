import React, { useState } from "react";
import { Pressable, View } from "react-native";
import * as api from "../../../client/src/api/admin/adminApi";
import { changePassword } from "../../../client/src/api/profile/profileApi";
import { PageHeader } from "../components/Shell";
import { Button, Card, Chip, Col, Columns, ErrorText, Field, FieldRow, Icon, Row, Select, T } from "../components/ui";
import { useLanguage } from "../context/LanguageContext";
import { useMessage } from "../context/MessageContext";
import { useAdminMutation } from "../hooks/useAdminMutation";
import { go } from "../router";
import { C } from "../theme";
import { formatDay, withCurrent } from "../utils/format";
import { toDateKey } from "../../../client/src/utils/employee/shift";

const OFFSETS = [5, 10, 15];
const Save = ({ icon = "check", ...props }) => <Row style={{ justifyContent: "flex-end" }}><Button icon={icon} {...props}/></Row>;

function Offers({ panel }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();
    const { settings } = panel;
    const [trigger, setTrigger] = useState(settings.confirmation_time_minutes);
    const [response, setResponse] = useState(settings.client_response_minutes);
    const [offsets, setOffsets] = useState(OFFSETS.filter(value => settings[`urgent_offer_${value}_enabled`]));
    const save = () => mutate(async () => {
        await api.saveSettings(panel.institution.id, { confirmation_time_minutes: trigger, client_response_minutes: response,
            ...Object.fromEntries(OFFSETS.map(value => [`urgent_offer_${value}_enabled`, offsets.includes(value)])) });
        showMessage(t.offerSaved);
    });
    return (
        <>
            <Card title={t.offerArrivalConfirmation}>
                <FieldRow>
                    <Select label={t.offerTriggerTime} value={trigger} onChange={setTrigger} options={withCurrent([5, 10, 15, 20, 25, 30, 45, 60], trigger).map(value => ({ value, label: `${value} ${t.offerMinBefore}` }))}/>
                    <Select label={`${t.offerResponseTime} ${t.offerResponseTimeShared}`} value={response} onChange={setResponse} options={withCurrent([1, 2, 3, 4, 5, 10, 15, 30, 60], response).map(value => ({ value, label: `${value}:00` }))}/>
                </FieldRow>
            </Card>
            <Card title={t.offerSpotAvailable}>
                <T weight="Medium" color={C.dark}>{t.webOptions}</T>
                <Row style={{ gap: 8 }}>
                    {OFFSETS.map(value => {
                        const on = offsets.includes(value);
                        return <Chip key={value} label={`+ ${value} ${t.min}`} checked={on} onPress={() => setOffsets(on ? offsets.filter(item => item !== value) : [...offsets, value])}/>;
                    })}
                </Row>
            </Card>
            <Card title={t.offerLastChance}><T color={C.dark} style={{ lineHeight: 21 }}>{t.offerLastMinuteNote}</T></Card>
            <Save title={t.adminSave} onPress={save}/>
        </>
    );
}

function Holiday({ panel }) {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const mutate = useAdminMutation();
    const [year, setYear] = useState(null);
    const [month, setMonth] = useState(null);
    const [day, setDay] = useState(null);
    const [description, setDescription] = useState("");
    const thisYear = Number(toDateKey().slice(0, 4));
    const days = year != null && month != null ? new Date(year, month + 1, 0).getDate() : 31;
    // Po zmianie miesiąca dzień może wypaść poza zakres (np. 31 lutego).
    const chosen = day != null && day <= days ? day : null;
    const pad = value => String(value).padStart(2, "0");
    const add = () => {
        if (year == null || month == null || chosen == null) return showMessage(t.holidayMissingDate, "error");
        return mutate(async () => {
            await api.addHoliday(panel.institution.id, { holiday_date: `${year}-${pad(month + 1)}-${pad(chosen)}`, description: description.trim() });
            showMessage(t.holidayAdded);
            setDay(null);
            setDescription("");
        });
    };
    const { holidays } = panel.institution.schedule;
    return (
        <>
            <Card title={t.settingsAddHoliday}>
                <FieldRow>
                    <Select label={t.holidayYear} placeholder={t.chooseYear} value={year} onChange={setYear} options={[0, 1, 2].map(i => ({ value: thisYear + i, label: String(thisYear + i) }))}/>
                    <Select label={t.holidayMonth} placeholder={t.chooseMonth} value={month} onChange={setMonth} options={Array.from({ length: 12 }, (_, i) => ({ value: i, label: new Date(2000, i, 1).toLocaleDateString(t.locale, { month: "long" }) }))}/>
                    <Select label={t.holidayDay} placeholder={t.chooseDay} value={chosen} onChange={setDay} options={Array.from({ length: days }, (_, i) => ({ value: i + 1, label: String(i + 1) }))}/>
                </FieldRow>
                <Field label={t.holidayDescription} placeholder={t.holidayDescriptionPlaceholder} value={description} onChangeText={setDescription}/>
                <Save icon="plus" title={t.holidayAdd} onPress={add}/>
            </Card>
            <Card title={t.webHolidays}>
                {!holidays.length && <T color={C.muted}>{t.webNoHolidays}</T>}
                {holidays.map(row => <Row key={row.holiday_date}><T weight="Medium" style={{ width: 180 }}>{formatDay(row.holiday_date, t)}</T><T color={C.muted} style={{ flex: 1 }}>{row.description}</T></Row>)}
            </Card>
        </>
    );
}

export function Password() {
    const { t } = useLanguage();
    const { showMessage } = useMessage();
    const [form, setForm] = useState({ current: "", next: "", confirm: "" });
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const save = async () => {
        if (busy) return;
        if (Object.values(form).some(value => !value)) { setError(t.fillAllFields); return; }
        if (form.next !== form.confirm) { setError(t.passwordsDoNotMatch); return; }
        if (form.next === form.current) { setError(t.newPasswordMustBeDifferent); return; }
        setBusy(true);
        try {
            await changePassword(form.current, form.next);
            setForm({ current: "", next: "", confirm: "" });
            showMessage(t.changePasswordSuccess);
        } catch (e) {
            setError(e.message === "Current password is incorrect" ? t.currentPasswordIncorrect : `${t.changePasswordError}\n${t.passwordRequirements}`);
        } finally { setBusy(false); }
    };
    const input = (key, label, autoComplete, message) => (
        <Field label={label} icon="lock" secure autoComplete={autoComplete} value={form[key]} error={message} onSubmitEditing={save}
            onChangeText={value => { setForm(current => ({ ...current, [key]: value })); setError(null); }}/>
    );
    const mismatch = error === t.passwordsDoNotMatch;
    return (
        <Card title={t.changePasswordTitle}>
            {input("current", t.currentPassword, "current-password")}
            {input("next", t.newPassword, "new-password")}
            {input("confirm", t.confirmNewPassword, "new-password", mismatch && error)}
            {!mismatch && <ErrorText>{error}</ErrorText>}
            <Save title={t.confirm} onPress={save} disabled={busy}/>
        </Card>
    );
}

export function Language() {
    const { t, language, setLanguage } = useLanguage();
    return (
        <Card title={t.languageTitle}>
            <View role="radiogroup" aria-label={t.languageTitle} style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
                {[["en", "English"], ["pl", "Polski"]].map(([code, label]) => {
                    const on = language === code;
                    return (
                        <Pressable key={code} role="radio" aria-checked={on} onPress={() => setLanguage(code)}
                            style={{ flexGrow: 1, flexBasis: 220, minHeight: 88, paddingHorizontal: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 20, borderWidth: 1, borderColor: on ? C.purple : C.border, backgroundColor: on ? C.tint : C.white }}>
                            <Row style={{ gap: 16 }}>
                                {/* Windows nie rysuje flag emoji, dlatego pokazujemy skrót języka. */}
                                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.lavender, alignItems: "center", justifyContent: "center" }}><T weight="SemiBold" color={C.purple}>{code.toUpperCase()}</T></View>
                                <T size={16} weight="SemiBold">{label}</T>
                            </Row>
                            {on && <Icon name="check" size={22} color={C.purple}/>}
                        </Pressable>
                    );
                })}
            </View>
        </Card>
    );
}

const TABS = [
    ["offers", "settingsOffers", "tag", Offers], ["holiday", "holidayTitle", "calendar", Holiday],
    ["password", "changePasswordTitle", "lock", Password], ["language", "languageTitle", "globe", Language],
];
const LINKS = [["institution/new", "settingsCreateService", "plus"], ["employees/new", "webNewEmployee", "users"]];

// Pozycja menu ustawień; color: kolor nieaktywnej pozycji (np. czerwony dla usuwania).
export function MenuItem({ path, label, icon, on, color = C.black }) {
    const { t } = useLanguage();
    return (
        <Pressable role="link" aria-current={on ? "page" : undefined} onPress={() => go(path)}
            style={({ hovered }) => ({ minHeight: 46, paddingHorizontal: 14, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: on ? C.tint : hovered ? C.grey : undefined })}>
            <Icon name={icon} color={on ? C.purple : color}/><T weight={on ? "SemiBold" : "Medium"} color={on ? C.purple : color}>{t[label]}</T>
        </Pressable>
    );
}

export default function SettingsScreen({ panel, tab }) {
    const { t } = useLanguage();
    const active = TABS.find(([key]) => key === tab) ?? TABS[0];
    const Content = active[3];
    const item = (path, label, icon, on) => <MenuItem key={path} path={path} label={label} icon={icon} on={on}/>;
    return (
        <>
            <PageHeader title={t.navSettings} sub={t.webSettingsSub}/>
            <Columns>
                <Col width={260}>
                    <Card style={{ padding: 12, gap: 4 }}>
                        {TABS.map(([key, label, icon]) => item(`settings/${key}`, label, icon, key === active[0]))}
                        {LINKS.map(([path, label, icon]) => item(path, label, icon, false))}
                    </Card>
                </Col>
                <Col><Content panel={panel}/></Col>
            </Columns>
        </>
    );
}
