import { API_URL } from "../auth/authApi";
import { getAccessToken } from "../auth/tokenStorage";

const WS_URL = API_URL.replace(/^http/, "ws");
const RECONNECT_MS = 3000;

// Połączenie realtime z backendem (/ws/queue/{service_id} albo /ws/user/{user_id}).
// Token idzie w pierwszej ramce (przeglądarka nie wyśle nagłówka Authorization).
// Po zerwaniu łączy się ponownie; zwraca funkcję zamykającą.
export function openRealtimeSocket(path, onMessage) {
    let socket = null;
    let closed = false;
    let retryTimer = null;

    const connect = async () => {
        if (closed) return;

        const token = await getAccessToken();
        if (closed || !token) return;

        socket = new WebSocket(`${WS_URL}${path}`);

        socket.onopen = () => {
            socket.send(JSON.stringify({ type: "authenticate", access_token: token }));
        };

        socket.onmessage = event => {
            try {
                onMessage(JSON.parse(event.data));
            } catch {
                // Niepoprawna ramka nie może zatrzymać połączenia.
            }
        };

        socket.onclose = () => {
            if (!closed) retryTimer = setTimeout(connect, RECONNECT_MS);
        };
    };

    connect();

    return () => {
        closed = true;
        clearTimeout(retryTimer);
        if (socket) {
            socket.onclose = null;
            socket.close();
        }
    };
}
