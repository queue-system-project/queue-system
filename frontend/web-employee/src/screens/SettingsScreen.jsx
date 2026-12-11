import React, { useState } from "react";
import { Linking, View } from "react-native";
import { PageHeader } from "../../../web/src/components/Shell";
import { Button, Card, Col, Columns, ConfirmDialog, ErrorText, Field, FieldRow, Row, T } from "../../../web/src/components/ui";
import { useAuth } from "../../../web/src/context/AuthContext";
import { useLanguage } from "../../../web/src/context/LanguageContext";
import { useMessage } from "../../../web/src/context/MessageContext";
import { Language, MenuItem, Password } from "../../../web/src/screens/SettingsScreen";
import { C } from "../../../web/src/theme";
import { fullName } from "../../../web/src/utils/format";
import { deleteAccount } from "../../../client/src/api/profile/profileApi";
import { legalTranslations } from "../../../client/src/translations/legalTranslations";

const SUPPORT = "office@qast.com";

// Formularz otwiera program pocztowy: backend nie ma osobnego zgłoszenia do pomocy technicznej.
function Help() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [name, setName] = useState(fullName(user));
    const [message, setMessage] = useState("");
    const [error, setError] = useState(null);
    const send = () => {
        if (!message.trim()) return setError(t.empMessageMissing);
        const body = encodeURIComponent(`${message.trim()}\n\n${name}`);
        return Linking.openURL(`mailto:${SUPPORT}?subject=${encodeURIComponent(`Qast – ${t.helpSupportTitle}`)}&body=${body}`);
    };
    return (
        <Card title={t.helpSupportTitle}>
            <T color={C.muted} style={{ lineHeight: 21 }}>{t.empHelpText}</T>
            <FieldRow>
                <Field label={t.formName} value={name} onChangeText={setName}/>
                <Field label={t.email} value={SUPPORT} readOnly/>
            </FieldRow>
            <Field label={t.empMessage} placeholder={t.empMessagePlaceholder} multiline value={message} error={error} onChangeText={value => { setMessage(value); setError(null); }}/>
            <Row style={{ justifyContent: "flex-end" }}><Button icon="send" title={t.empSend} onPress={send}/></Row>
        </Card>
    );
}

// Teksty prawne są w kolejności kluczy: nagłówki kończą się na "Title".
function Legal({ prefix, title }) {
    const { t, language } = useLanguage();
    const keys = Object.keys(legalTranslations[language]).filter(key => key.startsWith(prefix) && key !== title);
    return (
        <Card title={t[title]}>
            {keys.map(key => key.endsWith("Title")
                ? <T key={key} size={15} weight="SemiBold" style={{ marginTop: 6 }}>{t[key]}</T>
                : <T key={key} color={C.dark} style={{ lineHeight: 22 }}>{t[key]}</T>)}
        </Card>
    );
}

function DeleteAccount() {
    const { t } = useLanguage();
    const { signOut } = useAuth();
    const { showMessage } = useMessage();
    const [open, setOpen] = useState(false);
    const [error, setError] = useState(null);
    const remove = async () => {
        setOpen(false);
        try {
            await deleteAccount();
            showMessage(t.empAccountDeleted);
            await signOut();
        } catch (e) { setError(e.message); }
    };
    return (
        <Card title={t.deleteAccount}>
            <T color={C.dark} style={{ lineHeight: 21 }}>{t.empDeleteText}</T>
            <ErrorText>{error}</ErrorText>
            <Row style={{ justifyContent: "flex-end" }}><Button kind="danger" icon="trash-2" title={t.deleteAccount} onPress={() => setOpen(true)}/></Row>
            {open && <ConfirmDialog title={t.empDeleteTitle} text={t.empDeleteText} confirm={t.deleteAccount} onConfirm={remove} onClose={() => setOpen(false)}/>}
        </Card>
    );
}

const TABS = [
    ["password", "changePasswordTitle", "lock", Password], ["language", "languageTitle", "globe", Language],
    ["help", "helpSupportTitle", "help-circle", Help],
    ["terms", "termsConditionsTitle", "file-text", () => <Legal prefix="terms" title="termsConditionsTitle"/>],
    ["privacy", "privacyPolicyTitle", "shield", () => <Legal prefix="privacy" title="privacyPolicyTitle"/>],
    ["delete", "deleteAccount", "trash-2", DeleteAccount],
];

export default function SettingsScreen({ tab }) {
    const { t } = useLanguage();
    const active = TABS.find(([key]) => key === tab) ?? TABS[0];
    const Content = active[3];
    return (
        <>
            <PageHeader title={t.navSettings} sub={t.empSettingsSub}/>
            <Columns>
                <Col width={260}>
                    <Card style={{ padding: 12, gap: 4 }}>
                        {TABS.map(([key, label, icon]) => <MenuItem key={key} path={`settings/${key}`} label={label} icon={icon} on={key === active[0]} color={key === "delete" ? C.danger : C.black}/>)}
                    </Card>
                </Col>
                <Col><View style={{ gap: 20 }}><Content/></View></Col>
            </Columns>
        </>
    );
}
