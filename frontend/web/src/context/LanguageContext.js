import React, { createContext, useContext, useEffect, useState } from "react";
import * as Localization from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { authTranslations } from "../../../client/src/translations/authTranslations";
import { homeTranslations } from "../../../client/src/translations/homeTranslations";
import { profileTranslations } from "../../../client/src/translations/profileTranslations";
import { adminTranslations } from "../../../client/src/translations/adminTranslations";
import { webTranslations } from "../translations/webTranslations";

const LanguageContext = createContext();
const KEY = "app_language";

const deviceLanguage = () => (Localization.getLocales()[0]?.languageCode === "pl" ? "pl" : "en");

// extra: dodatkowe tłumaczenia innego panelu; nadpisują teksty domyślne.
export function LanguageProvider({ children, extra = [] }) {
    const [language, setLanguageState] = useState(deviceLanguage);

    useEffect(() => {
        AsyncStorage.getItem(KEY).then(saved => { if (saved === "pl" || saved === "en") setLanguageState(saved); });
    }, []);

    const setLanguage = value => { setLanguageState(value); AsyncStorage.setItem(KEY, value); };
    const t = Object.assign({}, ...[authTranslations, homeTranslations, profileTranslations, adminTranslations, webTranslations, ...extra].map(item => item[language]));

    return <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
