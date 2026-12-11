import React, { createContext, useContext, useEffect, useState } from "react";
import { clearAuthData, getAccessToken, getUserId } from "../../../client/src/api/auth/tokenStorage";
import { authorizedRequest } from "../../../client/src/api/authorizedRequest";
import { getUser } from "../../../client/src/api/user/userApi";
import { resetAdminPanel } from "../../../client/src/store/adminPanelStore";

const AuthContext = createContext(null);

// Wersja webowa nie rejestruje powiadomień push; odświeżanie zapewnia WebSocket.
// onReset czyści magazyn danych panelu przy zmianie konta (admin lub pracownik).
export function AuthProvider({ children, onReset = resetAdminPanel }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const [token, userId] = await Promise.all([getAccessToken(), getUserId()]);
                if (token && userId) setUser(await getUser(userId));
            } catch (error) {
                console.warn("Nie udało się odtworzyć sesji", error.message);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const signIn = account => { onReset(); setUser(account); };

    const signOut = async () => {
        onReset();
        try { await authorizedRequest("/api/auth/logout", "POST"); }
        catch (error) { console.warn("Nie udało się unieważnić sesji serwera", error.message); }
        await clearAuthData();
        window.location.hash = "";
        setUser(null);
    };

    return <AuthContext.Provider value={{ user, loading, signIn, signOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
