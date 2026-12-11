const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

// API, magazyn danych, narzędzia i tłumaczenia pochodzą wprost z aplikacji mobilnej (../client/src).
const sharedRoot = path.resolve(__dirname, "../client/src");
const config = getDefaultConfig(__dirname);

config.watchFolders = [...(config.watchFolders ?? []), sharedRoot];
config.resolver.resolveRequest = (context, name, platform) => {
    const origin = path.resolve(context.originModulePath);
    const isPackage = !name.startsWith(".") && !path.isAbsolute(name);
    // Biblioteki wspólnych plików bierzemy z web/node_modules, inaczej w stronie byłyby dwie kopie Reacta.
    if (isPackage && origin.startsWith(sharedRoot + path.sep)) {
        return context.resolveRequest({ ...context, originModulePath: path.join(__dirname, "index.js") }, name, platform);
    }
    return context.resolveRequest(context, name, platform);
};

module.exports = config;
