import { API_URL } from "../auth/authApi";
import { getAccessToken } from "../auth/tokenStorage";
import { getFreshAccessToken } from "../authorizedRequest";

const WS_URL = API_URL.replace(/^http/, "ws");
const RECONNECT_MS = 3000;

// Połączenie realtime z backendem (/ws/queue/{service_id} albo /ws/user/{user_id}).
// Token idzie w pierwszej ramce (przeglądarka nie wyśle nagłówka Authorization).
// Po zerwaniu łączy się ponownie; zwraca funkcję zamykającą.
export function openRealtimeSocket(path, onMessage) {
    let socket = null;
    let closed = false;
    let retryTimer = null;
    let refreshedAfterDenial = false;

    const connect = async () => {
        if (closed) return;

        let token;
        try { token = await getAccessToken(); }
        catch { return; }
        if (closed || !token) return;

        socket = new WebSocket(`${WS_URL}${path}`);

        socket.onopen = () => {
            socket.send(JSON.stringify({ type: "authenticate", access_token: token }));
        };

        socket.onmessage = event => {
            if (closed) return;
            try {
                const message = JSON.parse(event.data);
                // Poprawny snapshot kończy próbę odnowienia; kolejny token może wygasnąć później.
                if (["queue_snapshot", "user_snapshot"].includes(message?.type)) refreshedAfterDenial = false;
                onMessage(message);
            } catch {
                // Niepoprawna ramka nie może zatrzymać połączenia.
            }
        };

        // Po odmowie próbujemy raz odnowić sesję; brak dostępu nie tworzy pętli żądań.
        socket.onclose = async event => {
            if (closed) return;
            if (event.code === 1008 || event.code === 4001 || event.code === 4401) {
                if (refreshedAfterDenial) return;
                refreshedAfterDenial = true;
                try { await getFreshAccessToken(); } catch { return; }
            }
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
