// Store-asset capture only: report iPhone safe-area insets (the web build has none) so headers and the tab bar lay out as on a phone.
// @ts-ignore -- deep import of the real implementation (the package root is aliased to this file)
export * from "react-native-safe-area-context/lib/module/index";
export function useSafeAreaInsets() {
  const i = (globalThis as any).__FX_INSETS || { top: 59, bottom: 34, left: 0, right: 0 };
  return i;
}
