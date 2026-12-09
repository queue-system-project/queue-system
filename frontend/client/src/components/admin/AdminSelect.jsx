import React, { useRef, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { adminScreensStyles as styles } from "../../styles/admin/adminScreensStyle";

// options: [{ value, label }]
// compact: mała pigułka (np. liczby obok etykiety w jednym wierszu).
export default function AdminSelect({ value, options, placeholder, onChange, disabled, compact }) {
    const [open, setOpen] = useState(false);
    const scrollRef = useRef(null);

    const selected = options.find(option => option.value === value);

    return (
        <View style={compact && { flexShrink: 0 }}>
            <TouchableOpacity
                style={[styles.field, compact && styles.compactField, disabled && { opacity: 0.5 }]}
                activeOpacity={0.8}
                disabled={disabled}
                onPress={() => setOpen(!open)}
            >
                <Text style={[styles.fieldText, compact && styles.compactFieldText, !selected && styles.fieldPlaceholder]}>
                    {selected ? selected.label : placeholder}
                </Text>

                <Ionicons name={open ? "chevron-up" : "chevron-down"} size={compact ? 16 : 20} color="#111111"/>
            </TouchableOpacity>

            {open && (
                <ScrollView ref={scrollRef} style={[styles.selectOptions, compact && styles.compactOptions]} nestedScrollEnabled>
                    {options.map(option => (
                        <TouchableOpacity
                            key={option.value}
                            // Lista otwiera się przewinięta do wybranej opcji.
                            onLayout={option.value === value
                                ? event => scrollRef.current?.scrollTo({
                                    y: Math.max(0, event.nativeEvent.layout.y - 40),
                                    animated: false,
                                })
                                : undefined}
                            style={[
                                styles.selectOption,
                                option.value === value && styles.selectOptionSelected,
                            ]}
                            onPress={() => {
                                onChange(option.value);
                                setOpen(false);
                            }}
                        >
                            <Text style={styles.selectOptionText}>{option.label}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
