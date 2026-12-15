// Default Expo Metro config. When JIC_STORE_FIXTURES=1 (store-asset capture only), native-only modules
// are swapped for web shims so the real screens render in a browser with no device APIs.
// Without that variable this file changes nothing about the app.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

if (process.env.JIC_STORE_FIXTURES === "1") {
  const shims = {
    "expo-secure-store": "secure-store.ts",
    "expo-local-authentication": "local-authentication.ts",
    "expo-notifications": "notifications.ts",
    "expo-audio": "audio.ts",
    "react-native-safe-area-context": "safe-area-context.tsx",
  };
  const upstream = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (shims[moduleName]) {
      return { type: "sourceFile", filePath: path.join(__dirname, "store-assets", "shims", shims[moduleName]) };
    }
    return (upstream || context.resolveRequest)(context, moduleName, platform);
  };
}

module.exports = config;

