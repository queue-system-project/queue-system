const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

// API, magazyn danych i tłumaczenia pochodzą z aplikacji mobilnej (../client/src),
// a komponenty, czcionki i ekrany wspólne z panelem administratora (../web).
const sharedRoots = ["../client/src", "../web/src", "../web/assets"].map(dir => path.resolve(__dirname, dir));
const config = getDefaultConfig(__dirname);

config.watchFolders = [...(config.watchFolders ?? []), ...sharedRoots];
config.resolver.resolveRequest = (context, name, platform) => {
    const origin = path.resolve(context.originModulePath);
    const isPackage = !name.startsWith(".") && !path.isAbsolute(name);
    // Biblioteki wspólnych plików bierzemy z web-employee/node_modules, inaczej w stronie byłyby dwie kopie Reacta.
    if (isPackage && sharedRoots.some(root => origin.startsWith(root + path.sep))) {
        return context.resolveRequest({ ...context, originModulePath: path.join(__dirname, "index.js") }, name, platform);
    }
    return context.resolveRequest(context, name, platform);
};

module.exports = config;
