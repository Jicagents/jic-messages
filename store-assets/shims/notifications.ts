// Store-asset capture only: pretends notification permission is granted; nothing is scheduled or registered.
export const AndroidAudioContentType = { SONIFICATION: 4 } as const;
export const AndroidAudioUsage = { ALARM: 4 } as const;
export const AndroidImportance = { MAX: 5, HIGH: 4, DEFAULT: 3 } as const;
export const AndroidNotificationVisibility = { PUBLIC: 1 } as const;
export const SchedulableTriggerInputTypes = { TIME_INTERVAL: "timeInterval", DATE: "date" } as const;
export type NotificationResponse = any;
const granted = { granted: true, status: "granted", canAskAgain: true };
export async function getPermissionsAsync() { return granted; }
export async function requestPermissionsAsync() { return granted; }
export async function getExpoPushTokenAsync() { return { data: "" }; }
export async function scheduleNotificationAsync() { return "fixture"; }
export async function getAllScheduledNotificationsAsync() { return []; }
export async function cancelScheduledNotificationAsync() {}
export async function cancelAllScheduledNotificationsAsync() {}
export async function dismissAllNotificationsAsync() {}
export async function dismissNotificationAsync() {}
export async function setNotificationCategoryAsync() { return []; }
export async function setNotificationChannelAsync() { return null; }
export async function deleteNotificationChannelAsync() {}
export async function getNotificationChannelAsync() { return null; }
export async function getNotificationChannelsAsync() { return []; }
export function setNotificationHandler() {}
export function getLastNotificationResponse() { return null; }
export function clearLastNotificationResponse() {}
export const getLastNotificationResponseAsync = async () => null;
export function addNotificationReceivedListener() { return { remove() {} }; }
export function addNotificationResponseReceivedListener() { return { remove() {} }; }
