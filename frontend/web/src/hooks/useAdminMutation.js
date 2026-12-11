import { useRef } from "react";
import { useLanguage } from "../context/LanguageContext";
import { useMessage } from "../context/MessageContext";
import { refreshAdminPanel } from "../../../client/src/store/adminPanelStore";

// Blokada chroni przed podwójnym kliknięciem. Błąd API nie jest komunikatem sukcesu.
export function useAdminMutation() {
    const pending = useRef(false);
    const { showMessage } = useMessage();
    const { t } = useLanguage();
    return async action => {
        if (pending.current) return;
        pending.current = true;
        try {
            await action();
        } catch (error) {
            showMessage(error.message, "error");
        } finally {
            try { await refreshAdminPanel(); }
            catch (error) { showMessage(`${t.adminRefreshFailed}${error.message}`, "error"); }
            pending.current = false;
        }
    };
}
