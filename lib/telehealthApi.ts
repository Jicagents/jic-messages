import { useEffect, useState } from "react";
import { authorizedFetch, SignedOutError } from "./messageApi";
import { PING_EVERY_MS, SESSION_HEADER, telehealthUrl, type Gate } from "./telehealth";

// The telehealth unlock lives in memory only. Closing the app, signing out, or the idle time locks telehealth again.
let session = "";
let idleMinutes = 15;
let lastActive = Date.now();
let lastPing = 0;
let inCall = false;
let practiceZone = "America/Denver";
const lockListeners = new Set<(gate: Gate) => void>();

export class TelehealthLocked extends Error {
  gate: Gate;
  constructor(gate: Gate) {
    super("Telehealth locked");
    this.name = "TelehealthLocked";
    this.gate = gate;
  }
}

export class TelehealthApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "TelehealthApiError";
    this.status = status;
    this.code = code;
  }
}

export function setTelehealthSession(value: string) {
  session = value;
  lastActive = Date.now();
  lastPing = Date.now();
}

export function clearTelehealthSession() {
  session = "";
}

export function setIdleMinutes(minutes: number) {
  if (Number.isFinite(minutes) && minutes > 0) idleMinutes = minutes;
}

/** The practice's time zone, from the last status check. Visit times show in that zone. */
export function setPracticeZone(zone: string | undefined) {
  if (zone) practiceZone = zone;
}

export function getPracticeZone() {
  return practiceZone;
}

export function setInCall(on: boolean) {
  inCall = on;
  if (on) markActive();
}

function announceLock(gate: Gate) {
  session = "";
  for (const fn of lockListeners) fn(gate);
}

/** One telehealth action. Throws TelehealthLocked when the server wants the code again. */
export async function th<T = any>(op: string, body: Record<string, unknown> = {}, opts: { poll?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (session) headers[SESSION_HEADER] = session;
  const res = await authorizedFetch(telehealthUrl(), {
    method: "POST",
    headers,
    body: JSON.stringify({ op, ...body, ...(opts.poll ? { poll: true } : {}) }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    if (data?.error === "locked") {
      const gate: Gate = data.gate || { ok: false, reason: "no_session", needsEnroll: false, mfaRequired: false, enrolled: false };
      announceLock(gate);
      throw new TelehealthLocked(gate);
    }
    throw new SignedOutError();
  }
  if (!res.ok) throw new TelehealthApiError(String(data?.message || "Something went wrong. Try again."), res.status, String(data?.error || "server"));
  if (!opts.poll && op !== "status") { lastActive = Date.now(); lastPing = Date.now(); }
  return data as T;
}

/** A tap or keystroke on a telehealth screen. Tells the server about once a minute so the idle lock stays open. */
export function markActive() {
  lastActive = Date.now();
  if (session && Date.now() - lastPing > PING_EVERY_MS) {
    lastPing = Date.now();
    th("ping").catch(() => {});
  }
}

/** Locks on the phone the moment the idle time passes, so patient details leave the screen even before the next request. */
export function idleExpired(now = Date.now()): boolean {
  if (!session || inCall) return false;
  return now - lastActive > idleMinutes * 60_000;
}

export async function lockTelehealth() {
  const had = session;
  if (had) await th("lock").catch(() => {});
  announceLock({ ok: false, reason: "idle", needsEnroll: false, mfaRequired: true, enrolled: true });
}

export function hasTelehealthSession() {
  return Boolean(session);
}

/** Screens subscribe so any lock (server or idle) swaps them to the lock screen. */
export function useTelehealthLockEvents(onLock: (gate: Gate) => void) {
  useEffect(() => {
    lockListeners.add(onLock);
    return () => { lockListeners.delete(onLock); };
  }, [onLock]);
}

/** Checks the idle time every 15 seconds while a telehealth screen is open. */
export function useIdleWatch(enabled: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      if (idleExpired()) void lockTelehealth();
      setTick((t) => t + 1);
    }, 15_000);
    return () => clearInterval(id);
  }, [enabled]);
}
