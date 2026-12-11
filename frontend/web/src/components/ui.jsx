import React, { useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Feather } from "@expo/vector-icons";
import { C } from "../theme";
import { initials } from "../utils/format";
import { useLanguage } from "../context/LanguageContext";

// Poniżej tej szerokości kolumny układają się jedna pod drugą.
export const useNarrow = () => useWindowDimensions().width < 1100;

export function T({ size = 14, weight = "Regular", color = C.black, style, ...props }) {
    return <Text {...props} style={[{ fontSize: size, fontFamily: `Montserrat-${weight}`, color }, style]}/>;
}

export const Icon = ({ name, size = 18, color = C.black }) => <Feather name={name} size={size} color={color} aria-hidden/>;

export const Logo = ({ size = 30, light }) => (
    <Text style={{ fontFamily: "Capriola", fontWeight: "700", fontSize: size, color: light ? C.white : C.purple }}>
        <Text style={{ color: "#3BDB3D" }}>Q</Text>ast
    </Text>
);

export function Button({ title, icon, kind = "primary", onPress, disabled, style }) {
    const color = kind === "primary" ? C.white : kind === "danger" ? C.danger : C.black;
    return (
        <Pressable role="button" onPress={onPress} disabled={disabled}
            style={({ hovered }) => [s.button, kind === "primary" ? s.primary : s.secondary, hovered && s.hovered, disabled && s.disabled, style]}>
            {icon && <Icon name={icon} color={color}/>}
            <T weight="SemiBold" color={color}>{title}</T>
        </Pressable>
    );
}

export const IconButton = ({ icon, label, onPress, disabled, color, plain }) => (
    <Pressable role="button" aria-label={label} onPress={onPress} disabled={disabled}
        style={({ hovered }) => [s.iconButton, plain && { borderWidth: 0 }, hovered && { backgroundColor: C.grey }, disabled && s.disabled]}>
        <Icon name={icon} color={color}/>
    </Pressable>
);

export const Link = ({ title, icon, onPress, style }) => (
    <Pressable role="link" onPress={onPress} style={[s.link, style]}>
        {icon && <Icon name={icon} size={16} color={C.purple}/>}
        <T size={13} weight="SemiBold" color={C.purple}>{title}</T>
    </Pressable>
);

export const Badge = ({ label, color = C.grey }) => (
    <View style={[s.badge, { backgroundColor: color }]}><T size={12} weight="Medium" numberOfLines={1}>{label}</T></View>
);

// Przełącznik w kształcie etykiety (filtry, usługi, przesunięcia).
export const Chip = ({ label, checked, onPress, color = C.grey }) => (
    <Pressable role="checkbox" aria-checked={checked} onPress={onPress} style={[s.chip, { backgroundColor: checked ? C.purple : color }]}>
        {checked && <Icon name="check" size={14} color={C.white}/>}
        <T size={13} weight="Medium" color={checked ? C.white : C.black}>{label}</T>
    </Pressable>
);

export const H2 = ({ children }) => <T role="heading" aria-level={2} size={18} weight="SemiBold">{children}</T>;

export function Card({ title, right, children, style }) {
    return (
        <View style={[s.card, style]}>
            {(title || right) && <View style={s.cardHead}>{title ? <H2>{title}</H2> : <View/>}{right}</View>}
            {children}
        </View>
    );
}

export const Row = ({ children, style }) => <View style={[s.row, style]}>{children}</View>;

// Kolumny obok siebie na szerokim ekranie, pod sobą na wąskim.
export function Columns({ children, gap = 20 }) {
    const narrow = useNarrow();
    return <View style={{ flexDirection: narrow ? "column" : "row", gap, alignItems: narrow ? "stretch" : "flex-start" }}>{children}</View>;
}
export function Col({ width, children }) {
    const narrow = useNarrow();
    return <View style={[{ gap: 20, minWidth: 0 }, narrow ? null : width ? { width } : { flex: 1 }]}>{children}</View>;
}

export function Stat({ label, value, color = C.black, bg = C.white }) {
    const onPurple = bg === C.purple;
    return (
        <View style={[s.stat, { backgroundColor: bg }]}>
            <T size={13} weight="Medium" color={onPurple ? C.white : C.muted}>{label}</T>
            <T size={24} weight="SemiBold" color={onPurple ? C.white : color}>{value ?? "—"}</T>
        </View>
    );
}
export const Stats = ({ children }) => <View style={s.stats}>{children}</View>;

export function Avatar({ person, size = 40 }) {
    const round = { width: size, height: size, borderRadius: size / 2 };
    if (person?.profile_image) return <Image source={{ uri: person.profile_image }} style={round} alt=""/>;
    const text = initials(person);
    return (
        <View style={[s.avatar, round]}>
            {text ? <T size={Math.round(size * 0.34)} weight="SemiBold" color={C.purple}>{text}</T> : <Icon name="user" size={size / 2} color={C.purple}/>}
        </View>
    );
}
export const Person = ({ person, name, sub, size }) => (
    <Row style={{ flexShrink: 1 }}>
        <Avatar person={person} size={size}/>
        <View style={{ gap: 2, flexShrink: 1 }}>
            <T weight="Medium" numberOfLines={1}>{name}</T>
            {!!sub && <T size={12} color={C.muted} numberOfLines={1}>{sub}</T>}
        </View>
    </Row>
);

export const ErrorText = ({ children }) => children ? (
    <Row style={{ gap: 8 }}><Icon name="alert-circle" size={16} color={C.danger}/><T size={13} weight="Medium" color={C.danger} role="alert">{children}</T></Row>
) : null;

export function Field({ label, icon, error, secure, multiline, readOnly, style, ...input }) {
    const { t } = useLanguage();
    const [focused, setFocused] = useState(false);
    const [hidden, setHidden] = useState(true);
    return (
        <View style={[s.field, style]}>
            {label && <T weight="Medium" color={C.dark}>{label}</T>}
            <View style={[s.input, multiline && s.area, focused && s.focused, readOnly && { backgroundColor: C.grey }, error && s.invalid]}>
                {icon && <Icon name={icon} color={C.purple}/>}
                <TextInput {...input} aria-label={input["aria-label"] ?? label} aria-invalid={!!error} readOnly={readOnly} multiline={multiline}
                    secureTextEntry={secure && hidden} placeholderTextColor={C.muted}
                    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                    style={[s.inputText, multiline && { height: 100, paddingVertical: 14 }]}/>
                {secure && (
                    <Pressable role="button" aria-label={t.webShowPassword} aria-pressed={!hidden} onPress={() => setHidden(!hidden)} style={s.eye}>
                        <Icon name={hidden ? "eye-off" : "eye"}/>
                    </Pressable>
                )}
            </View>
            {typeof error === "string" && <ErrorText>{error}</ErrorText>}
        </View>
    );
}

// Pola obok siebie, o równej szerokości.
export const FieldRow = ({ children }) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
        {React.Children.map(children, child => <View style={{ flexGrow: 1, flexBasis: 180, minWidth: 0 }}>{child}</View>)}
    </View>
);

export const Toggle = ({ label, value, onChange }) => (
    <Row>
        <Switch aria-label={label} value={value} onValueChange={onChange} trackColor={{ true: C.purple, false: C.border }} thumbColor={C.white} activeThumbColor={C.white}/>
        <T style={{ flex: 1 }}>{label}</T>
    </Row>
);

// Natywna lista przeglądarki: obsługuje klawiaturę i czytniki ekranu bez dodatkowego kodu.
export function Select({ label, value, options, onChange, placeholder, style }) {
    const index = options.findIndex(item => item.value === value);
    return (
        <View style={[s.field, style]}>
            {label && <T weight="Medium" color={C.dark}>{label}</T>}
            <select aria-label={label ?? placeholder} value={index} onChange={event => onChange(options[Number(event.target.value)].value)} style={selectStyle}>
                {index < 0 && <option value={-1} disabled>{placeholder ?? ""}</option>}
                {options.map((item, i) => <option key={String(item.value)} value={i}>{item.label}</option>)}
            </select>
        </View>
    );
}

export function Search({ value, onChange, placeholder, width = 300 }) {
    return <Field aria-label={placeholder} icon="search" value={value} onChangeText={onChange} placeholder={placeholder} style={{ width, maxWidth: "100%" }}/>;
}

// columns: [{ label, width | flex, render(row) }]
export function Table({ columns, rows, empty, onRowPress, rowLabel }) {
    const cell = column => [s.cell, column.width ? { width: column.width } : { flex: 1, minWidth: 180 }];
    if (!rows.length) return <T color={C.muted} style={{ paddingVertical: 24, textAlign: "center" }}>{empty}</T>;
    return (
        <View style={{ overflowX: "auto" }}>
            <View role="table" style={{ minWidth: 620 }}>
                <View role="row" style={s.tableHead}>
                    {columns.map((column, i) => <View key={i} role="columnheader" style={cell(column)}><T size={12} weight="SemiBold" color={C.muted}>{column.label}</T></View>)}
                    {onRowPress && <View style={{ width: 44 }}/>}
                </View>
                {rows.map((row, r) => (
                    <View key={row.id} role="row" style={[s.tableRow, r < rows.length - 1 && s.line]}>
                        {columns.map((column, i) => (
                            <View key={i} role="cell" style={cell(column)}>
                                {typeof column.render(row) === "string" ? <T color={C.dark}>{column.render(row)}</T> : column.render(row)}
                            </View>
                        ))}
                        {onRowPress && <View role="cell"><IconButton plain icon="chevron-right" label={rowLabel(row)} onPress={() => onRowPress(row)}/></View>}
                    </View>
                ))}
            </View>
        </View>
    );
}

export function Dialog({ title, onClose, width = 560, children }) {
    const { t } = useLanguage();
    return (
        <Modal transparent visible onRequestClose={onClose} aria-label={title}>
            <ScrollView style={s.overlay} contentContainerStyle={s.overlayContent}>
                <View style={[s.dialog, { maxWidth: width }]}>
                    <View style={s.cardHead}>
                        <T role="heading" aria-level={2} size={22} weight="SemiBold" style={{ flexShrink: 1 }}>{title}</T>
                        <IconButton plain icon="x" label={t.webClose} onPress={onClose}/>
                    </View>
                    {children}
                </View>
            </ScrollView>
        </Modal>
    );
}

export function ConfirmDialog({ title, text, confirm, onConfirm, onClose }) {
    const { t } = useLanguage();
    return (
        <Dialog title={title} onClose={onClose} width={460}>
            <T size={15} color={C.dark} style={{ lineHeight: 23 }}>{text}</T>
            <Row>
                <Button title={t.cancel} onPress={onClose} style={{ flex: 1 }}/>
                <Button title={confirm} icon="trash-2" kind="danger" onPress={onConfirm} style={{ flex: 1 }}/>
            </Row>
        </Dialog>
    );
}

export const KeyValue = ({ label, children }) => (
    <View style={{ flexDirection: "row", gap: 16 }}>
        <T color={C.muted} style={{ width: 120 }}>{label}</T>
        <T weight="Medium" style={{ flex: 1, lineHeight: 21 }}>{children || "—"}</T>
    </View>
);

const selectStyle = {
    height: 46, width: "100%", border: `1px solid ${C.border}`, borderRadius: 23, padding: "0 40px 0 18px", fontFamily: "Montserrat-Regular", fontSize: 14,
    color: C.black, cursor: "pointer", appearance: "none", boxSizing: "border-box",
    background: `${C.white} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 16px center`,
};

const s = StyleSheet.create({
    button: { minHeight: 44, paddingHorizontal: 22, borderRadius: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    primary: { backgroundColor: C.purple },
    secondary: { backgroundColor: C.white, borderWidth: 1, borderColor: C.border },
    hovered: { opacity: 0.88 }, disabled: { opacity: 0.45 },
    iconButton: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" },
    link: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 28, alignSelf: "flex-start" },
    badge: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, alignSelf: "flex-start" },
    chip: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, flexDirection: "row", gap: 6, alignItems: "center" },
    card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 20, padding: 24, gap: 16 },
    cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    stats: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
    stat: { flexGrow: 1, flexBasis: 88, minWidth: 88, padding: 18, gap: 6, borderRadius: 16, borderWidth: 1, borderColor: C.border },
    avatar: { backgroundColor: C.lavender, alignItems: "center", justifyContent: "center" },
    field: { gap: 8, minWidth: 0 },
    input: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 18, borderWidth: 1, borderColor: C.border, borderRadius: 23, backgroundColor: C.white },
    area: { borderRadius: 18 }, focused: { borderColor: C.purple, boxShadow: `0 0 0 3px ${C.lavender}` }, invalid: { borderColor: C.danger, backgroundColor: "#FFF8F7" },
    inputText: { flex: 1, minWidth: 0, height: 44, fontSize: 14, fontFamily: "Montserrat-Regular", color: C.black, outlineStyle: "none" },
    eye: { width: 36, height: 44, alignItems: "center", justifyContent: "center", marginRight: -10 },
    tableHead: { flexDirection: "row", gap: 16, minHeight: 40, alignItems: "center", paddingHorizontal: 16, borderRadius: 12, backgroundColor: C.grey },
    tableRow: { flexDirection: "row", gap: 16, minHeight: 68, alignItems: "center", paddingHorizontal: 16 },
    line: { borderBottomWidth: 1, borderBottomColor: C.border },
    cell: { justifyContent: "center", minWidth: 0 },
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
    overlayContent: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 32 },
    dialog: { width: "100%", backgroundColor: C.white, borderRadius: 24, padding: 32, gap: 20 },
});
