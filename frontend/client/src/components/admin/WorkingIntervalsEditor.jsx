import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { useLanguage } from "../../context/LanguageContext";
import { DAYS } from "../../constants/admin/adminFormOptions";
import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

// Lista zachowuje wszystkie przedziały, także przerwy i godziny spoza kroków selektora.
export default function WorkingIntervalsEditor({ value, onChange }) {
    const { t } = useLanguage();
    const update = (index, key, text) => onChange(value.map((row, i) => i === index ? { ...row, [key]: text } : row));
    return DAYS.map((key, day) => <View key={key}>
        <Text style={styles.editDayLabel}>{t[key]}</Text>
        {value.map((row, index) => row.day_of_week !== day ? null : <View key={index} style={styles.editHoursRow}>
            {["start_time", "end_time"].map(field => <View key={field} style={[styles.field, { flex: 1 }]}>
                <TextInput accessibilityLabel={`${t[key]} ${field === "start_time" ? t.adminIntervalFrom : t.adminIntervalTo}`}
                    value={row[field]} onChangeText={text => update(index, field, text)}
                    placeholder="HH:MM" maxLength={5} style={styles.fieldText} />
            </View>)}
            <TouchableOpacity accessibilityLabel={t.adminRemoveInterval} onPress={() => onChange(value.filter((_, i) => i !== index))}>
                <Text style={{ color: "#F88", padding: 12 }}>×</Text>
            </TouchableOpacity>
        </View>)}
        <TouchableOpacity onPress={() => onChange([...value, { day_of_week: day, start_time: "09:00", end_time: "17:00" }])}>
            <Text style={{ color: "#AAAFFF", paddingVertical: 8 }}>{t.adminAddInterval}</Text>
        </TouchableOpacity>
    </View>);
}
