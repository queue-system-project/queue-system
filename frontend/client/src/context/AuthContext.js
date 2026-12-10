import React, {createContext, useContext, useEffect, useState, useCallback, useRef,} from "react";
import {getAccessToken, getUserId, clearAuthData,} from "../api/auth/tokenStorage";
import { getUser } from "../api/user/userApi";
import { registerForPushNotifications } from "../services/pushNotifications";
import { removePushDevice } from "../api/notifications/pushApi";
import { resetEmployeePanel } from "../store/employeePanelStore";
import { resetAdminPanel } from "../store/adminPanelStore";
import { authorizedRequest } from "../api/authorizedRequest";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [pushDeviceId, setPushDeviceId] = useState(null);
    const pushRegistration = useRef(null);

    useEffect(() => {
        if (!user?.id) return;

        let cancelled = false;

        pushRegistration.current = registerForPushNotifications()
            .then(device => {
                if (!cancelled && device?.id) {
                    setPushDeviceId(device.id);
                }
                return device;
            })
            .catch(error => {
                console.error("PUSH REGISTRATION ERROR:", error);
            });

        return () => {
            cancelled = true;
        };
    }, [user?.id]);

    // Odtworzenie sesji jest lokalne dla efektu uruchamianego przy starcie aplikacji.
    useEffect(() => {
    const restoreSession = async () => {
        try {
            const token = await getAccessToken();
            const userId = await getUserId();

            if (!token || !userId) {
                setUser(null);
                return;
            }

            const currentUser = await getUser(userId);

            setUser(currentUser);
        } catch (error) {
            console.log("RESTORE SESSION ERROR:", error);

            await clearAuthData();
            setUser(null);
        } finally {
            setLoading(false);
        }
    };
    restoreSession();
    }, []);

    const signIn = (userData) => {
        resetEmployeePanel();
        resetAdminPanel();
        setPushDeviceId(null);
        setUser(userData);
    };

    const signOut = useCallback(async ({ serverSessionRemoved = false } = {}) => {
        // Panel pracownika trzyma połączenia WebSocket i dane poprzedniego konta.
        resetEmployeePanel();
        resetAdminPanel();

        try {
            // Rejestracja rozpoczęta przed wylogowaniem musi zakończyć się przed odłączeniem urządzenia.
            const deviceId = pushDeviceId ?? (serverSessionRemoved ? null : (await pushRegistration.current)?.id);
            if (deviceId && !serverSessionRemoved) {
                await removePushDevice(deviceId);
            }
        } catch (error) {
            console.error("PUSH REMOVE ERROR:", error);
        } finally {
            // Wylogowanie unieważnia również sesję na serwerze i jej połączenia realtime.
            try { if (!serverSessionRemoved) await authorizedRequest("/api/auth/logout", "POST"); }
            catch (error) { console.warn("Nie udało się unieważnić sesji serwera", error.message); }
            setPushDeviceId(null);
            pushRegistration.current = null;
            await clearAuthData();
            setUser(null);
        }
    }, [pushDeviceId]);

    const updateUser = (userData) => {
        setUser(userData);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                isAuthenticated: !!user,
                signIn,
                signOut,
                updateUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside AuthProvider");
    }

    return context;
}
