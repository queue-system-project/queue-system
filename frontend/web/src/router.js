import { useSyncExternalStore } from "react";

// Nawigacja w adresie po "#": działa przycisk wstecz, odświeżenie strony i zwykły hosting plików.
const subscribe = fn => { window.addEventListener("hashchange", fn); return () => window.removeEventListener("hashchange", fn); };

export const parseRoute = hash => hash.replace(/^#?\/?/, "").split("/").filter(Boolean);
export const go = path => { window.location.hash = `/${path}`; };
export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
