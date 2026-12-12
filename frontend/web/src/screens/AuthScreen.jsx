import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { forgotPasswordUser, loginUser, resetPasswordUser, verifyResetCodeUser } from "../../../client/src/api/auth/authApi";
import { saveAuthData } from "../../../client/src/api/auth/tokenStorage";
import { getUser } from "../../../client/src/api/user/userApi";
import { Button, ErrorText, Field, Link, Logo, Select, T, useNarrow } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useMessage } from "../context/MessageContext";
import { C } from "../theme";
import { normalizeLogin } from "../utils/format";

const RESEND_SECONDS = 60;

function CodeInput({ value, onChange, error, onSubmit }) {
    const { t } = useLanguage();
    const input = useRef(null);
    useEffect(() => { input.current?.focus(); }, []);
    return (
        <View style={{ flexDirection: "row", gap: 16, justifyContent: "center" }}>
            {[0, 1, 2, 3].map(i => (
                <View key={i} aria-hidden style={[s.digit, i === Math.min(value.length, 5) && { borderColor: C.purple }, error && s.digitError]}>
                    <T size={24} weight="SemiBold">{value[i] ?? ""}</T>
                </View>
            ))}
            {/* Jedno niewidoczne pole nad kratkami: działa wklejanie i autouzupełnianie kodu. */}
            <TextInput ref={input} aria-label={t.webDigit} aria-invalid={!!error} value={value} maxLength={6} inputMode="numeric" autoComplete="one-time-code"
                onChangeText={text => onChange(text.replace(/\D/g, ""))} onSubmitEditing={onSubmit} style={s.hiddenInput}/>
        </View>
    );
}

export default function AuthScreen() {
    const { t, language, setLanguage } = useLanguage();
    const { showMessage } = useMessage();
    const { signIn } = useAuth();
    const narrow = useNarrow();
    const [step, setStep] = useState("login");
    const [login, setLogin] = useState("");
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [timer, setTimer] = useState(0);

    useEffect(() => {
        if (timer <= 0) return undefined;
        const id = setTimeout(() => setTimer(timer - 1), 1000);
        return () => clearTimeout(id);
    }, [timer]);

    const show = next => { setStep(next); setError(null); };
    const set = setter => value => { setter(value); setError(null); };
    // fetch zgłasza TypeError, gdy serwer jest nieosiągalny.
    const run = async (action, fallback) => {
        if (busy) return;
        setBusy(true);
        setError(null);
        try { await action(); }
        catch (e) { setError(e instanceof TypeError ? t.webNoConnection : fallback); }
        finally { setBusy(false); }
    };

    const submitLogin = () => {
        if (!login.trim() || !password) return setError(t.missingInfoMessage);
        return run(async () => {
            const data = await loginUser({ login: normalizeLogin(login), password });
            await saveAuthData(data);
            signIn(await getUser(data.user_id));
        }, t.loginError);
    };
    const sendCode = () => {
        if (!login.trim()) return setError(t.enterEmailOrPhone);
        return run(async () => {
            await forgotPasswordUser({ login: normalizeLogin(login) });
            setCode("");
            setTimer(RESEND_SECONDS);
            show("code");
        }, t.forgotPasswordError);
    };
    const submitCode = () => {
        if (code.length !== 6) return setError(t.codeError);
        return run(async () => {
            await verifyResetCodeUser({ login: normalizeLogin(login), code });
            show("reset");
        }, t.webIncorrectCode);
    };
    const submitReset = () => {
        if (!newPassword || !confirm) return setError(t.enterNewPassword);
        if (newPassword !== confirm) return setError(t.passwordsDoNotMatchTitle);
        return run(async () => {
            await resetPasswordUser({ login: normalizeLogin(login), verification_code: code, new_password: newPassword });
            showMessage(t.resetPasswordSuccess);
            setPassword("");
            setCode("");
            setNewPassword("");
            setConfirm("");
            show("login");
        }, `${t.resetPasswordError}\n${t.passwordRequirements}`);
    };

    const mismatch = error === t.passwordsDoNotMatchTitle;
    const buttons = (onConfirm, back) => (
        <View style={{ gap: 12 }}>
            <Button title={t.confirmButton} onPress={onConfirm} disabled={busy}/>
            <Button title={t.back} kind="secondary" onPress={() => show(back)}/>
        </View>
    );
    const hint = text => <T color={C.muted} style={{ textAlign: "center", lineHeight: 21 }}>{text}</T>;
    const loginField = props => <Field label={t.emailOrPhone} icon="mail" value={login} onChangeText={set(setLogin)} autoComplete="username" autoCapitalize="none" {...props}/>;
    const title = { login: t.loginTitle, forgot: t.forgotPasswordTitle, code: t.codeTitle, reset: t.resetPasswordTitle }[step];

    return (
        <View style={s.page}>
            {!narrow && (
                <View style={s.side}>
                    <Logo light/>
                    <T size={40} weight="SemiBold" color={C.white} style={{ maxWidth: 480, lineHeight: 48 }}>{t.webLoginTagline}</T>
                    <T size={16} color={C.white} style={{ maxWidth: 440, lineHeight: 24 }}>{t.webLoginDescription}</T>
                </View>
            )}
            <ScrollView role="main" style={{ flex: 1 }} contentContainerStyle={s.main}>
                <View style={{ alignSelf: "flex-end", width: 150 }}>
                    <Select placeholder={t.languageTitle} value={language} onChange={setLanguage} options={[{ value: "en", label: "English" }, { value: "pl", label: "Polski" }]}/>
                </View>
                <View style={s.center}>
                    <View style={s.form}>
                        <View style={{ alignItems: "center", gap: 16 }}>
                            <Logo size={50}/>
                            <T role="heading" aria-level={1} size={28} weight="SemiBold" style={{ textAlign: "center" }}>{title}</T>
                        </View>
                        {step === "login" && <>
                            {loginField({ onSubmitEditing: submitLogin })}
                            <Field label={t.password} icon="lock" secure value={password} onChangeText={set(setPassword)} autoComplete="current-password" onSubmitEditing={submitLogin}/>
                            <ErrorText>{error}</ErrorText>
                            <Link title={t.forgotPassword} onPress={() => show("forgot")} style={{ alignSelf: "flex-end" }}/>
                            <Button title={t.loginButton} onPress={submitLogin} disabled={busy}/>
                        </>}
                        {step === "forgot" && <>
                            {hint(t.webForgotHint)}
                            {loginField({ onSubmitEditing: sendCode, error })}
                            {buttons(sendCode, "login")}
                        </>}
                        {step === "code" && <>
                            {hint(t.codeSubtitle)}
                            <CodeInput value={code} onChange={set(setCode)} error={error} onSubmit={submitCode}/>
                            <View style={{ alignItems: "center", gap: 12 }}>
                                <ErrorText>{error}</ErrorText>
                                <View style={{ flexDirection: "row", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                                    <T color={C.muted}>{t.noCode}</T>
                                    {timer > 0 ? <T color={C.muted}>{t.webResendIn} {timer} s</T> : <Link title={t.resend} onPress={sendCode}/>}
                                </View>
                            </View>
                            {buttons(submitCode, "forgot")}
                        </>}
                        {step === "reset" && <>
                            <Field label={t.newPassword} icon="lock" secure value={newPassword} onChangeText={set(setNewPassword)} autoComplete="new-password" onSubmitEditing={submitReset}/>
                            <Field label={t.confirmPassword} icon="lock" secure value={confirm} onChangeText={set(setConfirm)} autoComplete="new-password" onSubmitEditing={submitReset} error={mismatch && error}/>
                            {!mismatch && <ErrorText>{error}</ErrorText>}
                            {buttons(submitReset, "login")}
                        </>}
                    </View>
                </View>
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    page: { flex: 1, flexDirection: "row", height: "100vh", backgroundColor: C.white },
    side: { width: "43%", backgroundColor: C.purple, padding: 64, justifyContent: "center", gap: 24 },
    main: { flexGrow: 1, padding: 32 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 32 },
    form: { width: "100%", maxWidth: 400, gap: 20 },
    digit: {
        width: 48,
        height: 56,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: C.border,
        alignItems: "center",
        justifyContent: "center"
    },

    hiddenInput: {
        position: "absolute",
        top: 0,
        width: "100%",
        height: 56,
        opacity: 0
    },
    digitError: { borderColor: C.danger, backgroundColor: "#FFF8F7" },
});
