import assert from "node:assert/strict";
import test from "node:test";
import { admitProblem, captionFromData, cleanCode, countdown, formatWhen, gateStep, groupKey, needsAttention, noShowLabel, noteIsEmpty, sortSchedule, telehealthEnabled, telehealthUrl, tileGrid, waitingGuests, type ScheduleVisit } from "./telehealth.ts";

test("the tab needs the server's enabled flag", () => {
  assert.equal(telehealthEnabled(null), false);
  assert.equal(telehealthEnabled({ enabled: "yes" }), false);
  assert.equal(telehealthEnabled({ enabled: false }), false);
  assert.equal(telehealthEnabled({ enabled: true }), true);
  assert.equal(telehealthUrl(), "https://jicagents.com/api/mobile/telehealth");
});

test("lock screen steps follow the portal: setup, finish setup, code, or continue", () => {
  assert.equal(gateStep({ ok: true }), "open");
  assert.equal(gateStep({ ok: false, reason: "no_session", needsEnroll: true, mfaRequired: true, enrolled: false }), "enroll");
  assert.equal(gateStep({ ok: false, reason: "no_session", needsEnroll: true, mfaRequired: true, enrolled: false, setupKey: "ABCD" }), "finish_enroll");
  assert.equal(gateStep({ ok: false, reason: "idle", needsEnroll: false, mfaRequired: true, enrolled: true }), "code");
  assert.equal(gateStep({ ok: false, reason: "idle", needsEnroll: false, mfaRequired: false, enrolled: false }), "continue");
});

test("codes and keys", () => {
  assert.equal(cleanCode("123 456"), "123456");
  assert.equal(cleanCode("1234567"), "123456");
  assert.equal(groupKey("ABCDEFGHIJ"), "ABCD EFGH IJ");
  assert.equal(countdown(65), "1:05");
});

test("no-show wording follows the server clock", () => {
  assert.equal(noShowLabel({ running: false, due: false, secondsLeft: 0, dueAt: "" }), "");
  assert.match(noShowLabel({ running: true, due: false, secondsLeft: 125, dueAt: "" }), /2:05/);
  assert.match(noShowLabel({ running: true, due: true, secondsLeft: 0, dueAt: "" }), /mark a no-show/);
});

test("admit waits for check-in, identity, an unlocked room and someone waiting", () => {
  const base = { checkedIn: true, identityConfirmed: true, locked: false, waiting: [{ id: "p", name: "Avery" }] };
  assert.equal(admitProblem(base), "");
  assert.match(admitProblem({ ...base, checkedIn: false }), /checked in/);
  assert.match(admitProblem({ ...base, identityConfirmed: false }), /identity/);
  assert.match(admitProblem({ ...base, locked: true }), /locked/);
  assert.match(admitProblem({ ...base, waiting: [] }), /Nobody/);
});

test("only guests who are actually waiting can be let in", () => {
  const g = waitingGuests([
    { id: "1", name: "A", relation: "family", state: "waiting", participantId: "p1", recent: true },
    { id: "2", name: "B", relation: "family", state: "invited" },
    { id: "3", name: "C", relation: "family", state: "waiting", participantId: "p3", recent: false },
  ]);
  assert.deepEqual(g.map((x) => x.id), ["1"]);
});

test("captions read only the captions topic and the text kind", () => {
  const enc = (o: unknown) => new TextEncoder().encode(JSON.stringify(o));
  assert.equal(captionFromData(enc({ k: "t", t: "hello" }), "captions"), "hello");
  assert.equal(captionFromData(enc({ k: "on" }), "captions"), null);
  assert.equal(captionFromData(enc({ k: "t", t: "x" }), "chat"), null);
  assert.equal(captionFromData(new Uint8Array([1, 2, 3]), "captions"), null);
});

test("tiles for up to four people", () => {
  assert.deepEqual(tileGrid(1), { columns: 1, rows: 1 });
  assert.deepEqual(tileGrid(2), { columns: 1, rows: 2 });
  assert.deepEqual(tileGrid(4), { columns: 2, rows: 2 });
});

test("notes", () => {
  assert.equal(noteIsEmpty("soap", { subjective: " " }), true);
  assert.equal(noteIsEmpty("soap", { plan: "Rest" }), false);
  assert.equal(noteIsEmpty("free", { text: "" }), true);
});

test("schedule: soonest first; attention flags", () => {
  const v = (id: string, at: string, status: ScheduleVisit["status"] = "scheduled"): ScheduleVisit => ({ id, scheduled_at: at, duration_minutes: 20, status, patient_name: "Avery Demo", visit_type: "", provider_name: "", demo: true, language: "en", on_demand: false, checked_in: false, new_message: false });
  const out = sortSchedule([v("c", "2026-12-02T16:00:00Z"), v("b", "2026-12-01T18:00:00Z"), v("a", "2026-12-01T17:00:00Z", "ended")]);
  assert.deepEqual(out.map((x) => x.id), ["a", "b", "c"]);
  assert.equal(needsAttention({ status: "waiting", checked_in: true, new_message: false }), true);
  assert.equal(needsAttention({ status: "scheduled", checked_in: false, new_message: true }), true);
  assert.equal(needsAttention({ status: "scheduled", checked_in: false, new_message: false }), false);
});

test("times read Today and Tomorrow in the practice's zone", () => {
  const now = Date.parse("2026-12-01T17:00:00Z");
  assert.match(formatWhen("2026-12-01T20:30:00Z", "America/Denver", now), /^Today 1:30/);
  assert.match(formatWhen("2026-12-02T20:30:00Z", "America/Denver", now), /^Tomorrow/);
});
