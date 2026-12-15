// Store-asset capture only: browser stand-in for expo-secure-store (localStorage, no real secrets).
const P = "jicfx:";
export async function getItemAsync(key: string) { return window.localStorage.getItem(P + key); }
export async function setItemAsync(key: string, value: string) { window.localStorage.setItem(P + key, value); }
export async function deleteItemAsync(key: string) { window.localStorage.removeItem(P + key); }
export const isAvailableAsync = async () => true;
