// Telehealth for providers and front desk. Pure helpers only (no React Native imports) so they can be unit tested.
// Patients never use this app: they join on the web at /v/<code>.
const API = "https://jicagents.com";

export const telehealthUrl = () => `${API}/api/mobile/telehealth`;
export const SESSION_HEADER = "X-Telehealth-Session";
export const MAX_IN_ROOM = 4;
export const POLL_MS = 5000;
export const SCHEDULE_POLL_MS = 15000;
export const PING_EVERY_MS = 60_000;

export type Role = "admin" | "owner" | "provider" | "front_desk";
export type VisitStatus = "scheduled" | "waiting" | "in_progress" | "ended" | "no_show" | "cancelled";

export type Gate =
  | { ok: true }
  | { ok: false; reason: "no_session" | "idle" | "expired"; needsEnroll: boolean; mfaRequired: boolean; enrolled: boolean; setupKey?: string; setupLink?: string };

export type Status =
  | { enabled: false; role: Role; demo: boolean }
  | { enabled: true; role: Role; name: string; practice: string; zone: string; demo: boolean; lock: { on: boolean; mfaRequired: boolean; idleMinutes: number }; gate: Gate };

export type ScheduleVisit = {
  id: string; scheduled_at: string; duration_minutes: number; status: VisitStatus; patient_name: string; visit_type: string;
  provider_name: string; demo: boolean; language: "en" | "es"; on_demand: boolean; checked_in: boolean; new_message: boolean;
};

export type ChatMessage = { id: string; role: "patient" | "guest" | "staff"; name: string; text: string; at: string };
export type Guest = { id: string; name: string; relation: string; state: "invited" | "waiting" | "admitted" | "removed"; participantId?: string; recent?: boolean };
export type NoShow = { running: boolean; due: boolean; secondsLeft: number; dueAt: string };

export type LiveState = {
  status: VisitStatus; locked: boolean; identityConfirmed: boolean; checkedIn: boolean; typedName: string; bookedName: string;
  nameMatch: { match: boolean; exact?: boolean } | null;
  waiting: { id: string; name: string }[];
  people: { identity: string; name: string; role: "patient" | "provider" | "guest"; inRoom: boolean }[];
  noShow: NoShow; guests: Guest[]; chat: ChatMessage[] | null;
};

export type NoteBody = { subjective?: string; objective?: string; assessment?: string; plan?: string; text?: string };

export type VisitView = {
  visit: { id: string; status: VisitStatus; scheduled_at: string; duration_minutes: number; visit_type: string; language: "en" | "es"; demo: boolean; on_demand: boolean; provider_name: string; provider_email: string; identity_confirmed: boolean; identity_confirmed_by: string; room_locked: boolean; provider_joined: boolean };
  patient: { name: string; dob: "matched" | "given_at_join" | "at_join" | "pending"; has_phone: boolean; has_email: boolean };
  checkin: { typed_name: string; address: string; callback: string; private_place: boolean } | null;
  nameCheck: { match: boolean; exact?: boolean } | null;
  window: { opens: string; closes: string; state: string };
  link: string;
  options: { chat: boolean; guests: boolean; captions: boolean };
  can: { host: boolean; closed: boolean; confirm: boolean; admit: boolean; send_link: boolean; notes: boolean };
  intake: { available: false } | { available: true; submitted: boolean; access: string; at?: string; items: { label: string; answer: string }[] };
  note: { access: string; status: "draft" | "signed" | null; kind: "soap" | "free"; signed_at: string | null; signed_by: string | null; body: NoteBody | null; addenda: { author: string; at: string; text: string }[] };
  live: LiveState;
};

/** The tab shows only when the server says telehealth is on for this practice. */
export function telehealthEnabled(status: unknown): boolean {
  return !!status && typeof status === "object" && (status as { enabled?: unknown }).enabled === true;
}

export const STATUS_LABEL: Record<VisitStatus, string> = {
  scheduled: "Scheduled", waiting: "Checked in", in_progress: "In visit", ended: "Ended", no_show: "No-show", cancelled: "Cancelled",
};

export function statusLabel(status: string): string {
  return (STATUS_LABEL as Record<string, string>)[status] || status;
}

export function isClosed(status: string): boolean {
  return status === "ended" || status === "no_show" || status === "cancelled";
}

/** What the lock screen asks for. */
export function gateStep(gate: Gate | null | undefined): "open" | "enroll" | "finish_enroll" | "code" | "continue" {
  if (!gate || gate.ok) return "open";
  if (gate.needsEnroll && !gate.setupKey) return "enroll";
  if (gate.needsEnroll && gate.setupKey) return "finish_enroll";
  if (gate.mfaRequired) return "code";
  return "continue";
}

export function gateReason(gate: Gate | null | undefined): string {
  if (!gate || gate.ok) return "";
  if (gate.reason === "idle") return "Telehealth locked after a period without activity.";
  if (gate.reason === "expired") return "Your telehealth session ended. Unlock to continue.";
  return "Unlock telehealth to continue.";
}

/** Six digits, spaces allowed while typing. */
export function cleanCode(raw: string): string {
  return String(raw ?? "").replace(/\D/g, "").slice(0, 6);
}

/** Setup key in groups of four, easier to type into an authenticator app. */
export function groupKey(key: string): string {
  return String(key || "").replace(/(.{4})/g, "$1 ").trim();
}

export function countdown(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** No-show: the provider's clock runs 5 minutes after they enter, only while the patient has not checked in. */
export function noShowLabel(n: NoShow | null | undefined): string {
  if (!n?.running) return "";
  return n.due ? "The patient has not checked in. You can mark a no-show." : `No-show available in ${countdown(n.secondsLeft)}`;
}

export function nameCheckLabel(check: { match: boolean; exact?: boolean } | null | undefined): string {
  if (!check) return "Not checked in yet";
  return check.exact ? "Matches" : check.match ? "Close match" : "Does not match";
}

export const DOB_LABEL: Record<VisitView["patient"]["dob"], string> = {
  matched: "Matched at check-in",
  given_at_join: "Given at join (booked by phone). Confirm it on camera.",
  at_join: "Booked by phone. The patient gives it when they join.",
  pending: "Not checked in yet",
};

/** Admit is offered only after identity is confirmed and someone is waiting. */
export function admitProblem(live: Pick<LiveState, "identityConfirmed" | "waiting" | "locked" | "checkedIn">): string {
  if (!live.checkedIn) return "The patient has not checked in yet.";
  if (!live.identityConfirmed) return "Confirm the patient's identity first.";
  if (live.locked) return "The room is locked. Unlock it to let someone in.";
  if (!live.waiting.length) return "Nobody is waiting right now.";
  return "";
}

export function waitingGuests(guests: Guest[] | null | undefined): Guest[] {
  return (guests || []).filter((g) => g.state === "waiting" && g.participantId && g.recent !== false);
}

export function roomCount(people: LiveState["people"] | null | undefined): number {
  return (people || []).length;
}

/** Captions come from the patient's and guests' browsers over the LiveKit data channel, topic "captions". Never stored. */
export function captionFromData(bytes: Uint8Array | ArrayLike<number>, topic: string | undefined): string | null {
  if (topic !== "captions") return null;
  try {
    const text = typeof TextDecoder !== "undefined" ? new TextDecoder().decode(bytes as Uint8Array) : String.fromCharCode(...Array.from(bytes));
    const m = JSON.parse(text) as { k?: string; t?: unknown };
    return m.k === "t" ? String(m.t ?? "").slice(-300) : null;
  } catch {
    return null;
  }
}

/** Ask the others' browsers to start captioning their speech (the same message the portal sends). */
export const CAPTIONS_ON_MESSAGE = JSON.stringify({ k: "on" });

/** Tile grid for up to four people: one big, two stacked, or a 2x2 grid. */
export function tileGrid(n: number): { columns: number; rows: number } {
  if (n <= 1) return { columns: 1, rows: 1 };
  if (n === 2) return { columns: 1, rows: 2 };
  return { columns: 2, rows: 2 };
}

export const NOTE_FIELDS: { key: keyof NoteBody; label: string }[] = [
  { key: "subjective", label: "Subjective" },
  { key: "objective", label: "Objective" },
  { key: "assessment", label: "Assessment" },
  { key: "plan", label: "Plan" },
];

export function noteIsEmpty(kind: "soap" | "free", body: NoteBody): boolean {
  if (kind === "free") return !String(body.text || "").trim();
  return NOTE_FIELDS.every((f) => !String(body[f.key] || "").trim());
}

export function formatWhen(iso: string, zone: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const opts: Intl.DateTimeFormatOptions = { timeZone: zone || "America/Denver", hour: "numeric", minute: "2-digit" };
  const day = (x: number) => new Intl.DateTimeFormat("en-CA", { timeZone: zone || "America/Denver" }).format(new Date(x));
  const time = new Intl.DateTimeFormat("en-US", opts).format(new Date(t));
  if (day(t) === day(now)) return `Today ${time}`;
  if (day(t) === day(now + 86_400_000)) return `Tomorrow ${time}`;
  return `${new Intl.DateTimeFormat("en-US", { timeZone: zone || "America/Denver", weekday: "short", month: "short", day: "numeric" }).format(new Date(t))} ${time}`;
}

/** In time order, soonest first (the server already limits the list to today and the next week). */
export function sortSchedule(visits: ScheduleVisit[]): ScheduleVisit[] {
  return [...visits].sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at));
}

export function needsAttention(v: Pick<ScheduleVisit, "status" | "checked_in" | "new_message">): boolean {
  return v.status === "waiting" || (v.status === "scheduled" && v.checked_in) || v.new_message;
}
