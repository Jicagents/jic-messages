// Store-asset capture only: pretends the phone has a screen lock and the unlock succeeds.
export enum SecurityLevel { NONE = 0, SECRET = 1, BIOMETRIC_WEAK = 2, BIOMETRIC_STRONG = 3 }
export async function getEnrolledLevelAsync() { return SecurityLevel.BIOMETRIC_STRONG; }
export async function hasHardwareAsync() { return true; }
export async function isEnrolledAsync() { return true; }
export async function authenticateAsync() { return { success: true as const }; }
