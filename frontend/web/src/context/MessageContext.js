import React, { createContext, useContext, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { C } from "../theme";

const MessageContext = createContext();

export function MessageProvider({ children }) {
    const [message, setMessage] = useState(null);
    const timer = useRef(null);

    const showMessage = (text, type = "success") => {
        clearTimeout(timer.current);
        setMessage({ text, type });
        timer.current = setTimeout(() => setMessage(null), 5000);
    };

    return (
        <MessageContext.Provider value={{ showMessage }}>
            {children}
            <View style={styles.area} pointerEvents="none" role="status" aria-live="polite">
                {message && (
                    <View style={[styles.toast, { borderLeftColor: message.type === "error" ? C.danger : C.greenText }]}>
                        <Text style={styles.text}>{message.text}</Text>
                    </View>
                )}
            </View>
        </MessageContext.Provider>
    );
}

export const useMessage = () => useContext(MessageContext);

const styles = StyleSheet.create({
    area: { position: "fixed", top: 88, right: 32, zIndex: 10000 },
    toast: { backgroundColor: C.white, borderLeftWidth: 5, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 20, maxWidth: 420, boxShadow: "0 8px 32px rgba(0,0,0,0.18)" },
    text: { fontFamily: "Montserrat-Medium", fontSize: 14, color: C.black, lineHeight: 20 },
});
