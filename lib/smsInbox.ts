// Owner-only text inbox (toll-free number). Pure helpers; the screens do the fetching.
const API = "https://jicagents.com";

export const smsThreadsUrl = () => `${API}/api/mobile/sms-threads`;
export const smsThreadUrl = (id: string) => `${API}/api/mobile/sms-thread?id=${encodeURIComponent(id)}`;
export const smsReplyUrl = () => `${API}/api/mobile/sms-reply`;
export const MAX_REPLY = 1000;

export type SmsThread = {
  id: string;
  contact_number: string;
  contact_name: string | null;
  last_message_at: string;
  last_preview: string;
  unread: number;
  opted_out: boolean;
};

export type SmsMessage = {
  id: string;
  direction: "in" | "out";
  body: string;
  status?: string | null;
  error?: string | null;
  created_at: string;
};

/** The Texts tab shows only when the server says this profile is on the owner list (me.features.sms_inbox). */
export function smsInboxEnabled(me: unknown): boolean {
  if (!me || typeof me !== "object") return false;
  const features = (me as { features?: unknown }).features;
  return !!features && typeof features === "object" && (features as { sms_inbox?: unknown }).sms_inbox === true;
}

/** Push opens use data.smsThreadId (the thread's UUID). Anything else is ignored. */
export function smsThreadIdFromData(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const raw = (data as Record<string, unknown>).smsThreadId;
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

export function threadTitle(t: { contact_name?: string | null; contact_number: string }, format: (n: string) => string): string {
  return t.contact_name?.trim() || format(t.contact_number);
}

/** What the reply box allows: some text, not too long, and not to a number that sent STOP. */
export function replyProblem(text: string, optedOut: boolean): string {
  if (optedOut) return "This number replied STOP, so you cannot text it. They can text START to opt back in.";
  const body = text.trim();
  if (!body) return "Type a message first.";
  if (body.length > MAX_REPLY) return `Keep replies under ${MAX_REPLY} characters.`;
  return "";
}
