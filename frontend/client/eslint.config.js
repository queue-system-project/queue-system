// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  // Globalne funkcje Jesta obowiązują wyłącznie w testach, nie w kodzie aplikacji.
  {
    files: ["**/__tests__/**/*.[jt]s?(x)"],
    languageOptions: { globals: { jest: "readonly", test: "readonly", it: "readonly", expect: "readonly", describe: "readonly", beforeEach: "readonly", afterEach: "readonly" } },
  },
  {
    ignores: ["dist/*"],
  }
]);
