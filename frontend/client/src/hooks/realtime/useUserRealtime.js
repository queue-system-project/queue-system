import { useEffect, useState } from "react";
import { API_URL } from "../../api/auth/authApi";
import { getAccessToken, getUserId } from "../../api/auth/tokenStorage";
import { useAuth } from "../../context/AuthContext";

export default function useUserRealtime(onSnapshot) {
    const { isAuthenticated } = useAuth();
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        if (!isAuthenticated) return;

        let socket = null;
        let reconnectTimer = null;
        let disposed = false;

        const reconnect = () => {
            if (disposed) return;

            clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(connect, 5000);
        };

        async function connect() {
            try {
                const userId = await getUserId();
                const token = await getAccessToken();

                if (disposed || !userId || !token) return;

                const wsUrl = API_URL
                    .replace(/^http/, "ws")
                    .replace(/\/$/, "");

                socket = new WebSocket(
                    `${wsUrl}/ws/user/${userId}`
                );

                socket.onopen = () => {
                    socket.send(JSON.stringify({
                        type: "authenticate",
                        access_token: token,
                    }));
                };

                socket.onmessage = event => {
                    if (disposed) return;

                    try {
                        const message = JSON.parse(event.data);

                        if (message.type === "user_snapshot") {
                            setConnected(true);
                            onSnapshot(message.data);
                        }
                    } catch (error) {
                        console.error("WEBSOCKET MESSAGE ERROR:", error);
                    }
                };

                socket.onerror = () => {
                    socket.close();
                };

                socket.onclose = () => {
                    if (disposed) return;

                    setConnected(false);
                    reconnect();
                };

            } catch (error) {
                console.error("WEBSOCKET ERROR:", error);
                reconnect();
            }
        }

        connect();

        return () => {
            disposed = true;

            clearTimeout(reconnectTimer);
            socket?.close();

            setConnected(false);
        };
    }, [isAuthenticated, onSnapshot]);

    return connected;
}