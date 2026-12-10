import { useRef } from "react";
import { useMessage } from "../context/MessageContext";
import { refreshAdminPanel } from "../store/adminPanelStore";

// Blokada chroni przed podwójnym kliknięciem. Błąd API nie jest komunikatem sukcesu.
export function useAdminMutation() {
    const pending = useRef(false);
    const { showMessage } = useMessage();
    return async action => {
        if (pending.current) return;
        pending.current = true;
        try {
            await action();
        } catch (error) {
            showMessage(error.message, "error");
        } finally {
            try { await refreshAdminPanel(); }
            catch (error) { showMessage(`Nie udało się odświeżyć danych: ${error.message}`, "error"); }
            pending.current = false;
        }
    };
}
