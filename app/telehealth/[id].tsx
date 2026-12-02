import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { routeParam, SignedOutError } from "../../lib/messageApi";
import {
  admitProblem, DOB_LABEL, formatWhen, isClosed, nameCheckLabel, NOTE_FIELDS, noShowLabel, noteIsEmpty, POLL_MS, waitingGuests,
  type LiveState, type NoteBody, type VisitView,
} from "../../lib/telehealth";
import { getPracticeZone, markActive, th, TelehealthApiError, TelehealthLocked, useIdleWatch, useTelehealthLockEvents } from "../../lib/telehealthApi";
import { formatUsPhone } from "../../lib/phone";
import { Screen } from "../../components/Screen";
import { Card, PrimaryButton, SectionLabel, Toast } from "../../components/ui";
import { TelehealthGate } from "../../components/telehealth/TelehealthGate";
import { DemoBanner, StatusPill } from "../../components/telehealth/bits";
import { colors, radius, space, type } from "../../lib/theme";

// One visit: the waiting room (who is waiting, check-in, identity, intake, chat), the room controls, no-show, and notes.
export default function TelehealthVisit() {
  const id = routeParam(useLocalSearchParams<{ id?: string | string[] }>().id);
  const [view, setView] = useState<VisitView | null>(null);
  const [live, setLive] = useState<LiveState | null>(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState("");
  const [chatText, setChatText] = useState("");
  const [noteKind, setNoteKind] = useState<"soap" | "free">("soap");
  const [note, setNote] = useState<NoteBody>({});
  const [addendum, setAddendum] = useState("");
  const noteTouched = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useTelehealthLockEvents(useCallback(() => { setLocked(true); setView(null); setLive(null); }, []));
  useIdleWatch(!locked);

  const say = (text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  };

  const fail = useCallback((e: unknown) => {
    if (e instanceof SignedOutError) { router.replace("/"); return; }
    if (e instanceof TelehealthLocked) return;
    setError(e instanceof TelehealthApiError ? e.message : "Network error. Try again.");
  }, []);

  const load = useCallback(async () => {
    try {
      const v = await th<VisitView>("visit", { visit: id });
      setView(v);
      setLive(v.live);
      if (!noteTouched.current) {
        setNoteKind(v.note.kind === "free" ? "free" : "soap");
        setNote(v.note.body || {});
      }
      setError("");
    } catch (e) { fail(e); }
  }, [id, fail]);

  const poll = useCallback(async () => {
    try { setLive(await th<LiveState>("state", { visit: id }, { poll: true })); } catch (e) { if (!(e instanceof TelehealthApiError)) fail(e); }
  }, [id, fail]);

  useFocusEffect(useCallback(() => { if (!locked) void load(); }, [load, locked]));
  useEffect(() => {
    if (locked) return;
    const t = setInterval(poll, POLL_MS);
    return () => clearInterval(t);
  }, [poll, locked]);

  async function act(op: string, body: Record<string, unknown> = {}, done?: string) {
    setBusy(op); setError("");
    try {
      const r = await th(op, { visit: id, ...body });
      if (done) say(done);
      await load();
      return r;
    } catch (e) { fail(e); return null; } finally { setBusy(""); }
  }

  if (locked) {
    return (
      <Screen title="Telehealth" back>
        <TelehealthGate onUnlocked={() => { setLocked(false); void load(); }} />
      </Screen>
    );
  }

  if (!view || !live) {
    return <Screen title="Visit" back><Text style={type.muted}>{error || "Loading…"}</Text></Screen>;
  }

  const v = view.visit;
  const closed = isClosed(live.status);
  const problem = admitProblem(live);
  const guests = waitingGuests(live.guests);
  const inRoom = live.people.filter((p) => p.role !== "provider");
  const signed = view.note.status === "signed";

  const confirmSign = () => {
    if (noteIsEmpty(noteKind, note)) return setError("Write the note before signing it.");
    Alert.alert("Sign and lock this note?", "A signed note cannot change. Corrections are added as addenda.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign and lock", style: "destructive", onPress: () => { noteTouched.current = false; void act("note-sign", { kind: noteKind, ...note, confirm_sign: true }, "Note signed and locked."); } },
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={{ flex: 1 }} onTouchStart={markActive}>
        <Screen title={view.patient.name || "Visit"} back>
          {v.demo ? <DemoBanner /> : null}
          <Card style={{ gap: space.sm }}>
            <View style={styles.rowBetween}>
              <Text style={styles.when}>{v.on_demand ? "On-demand visit" : formatWhen(v.scheduled_at, getPracticeZone())}</Text>
              <StatusPill status={live.status} />
            </View>
            <Text style={type.muted}>{[v.visit_type, v.provider_name || "Unassigned", `${v.duration_minutes} min`, v.language === "es" ? "Spanish" : ""].filter(Boolean).join(" · ")}</Text>
            {live.locked ? <Text style={styles.warn}>Room locked. Nobody new can be let in.</Text> : null}
            {noShowLabel(live.noShow) ? <Text style={live.noShow.due ? styles.warn : type.muted}>{noShowLabel(live.noShow)}</Text> : null}
          </Card>

          {/* Room */}
          {!closed ? (
            <Card style={{ gap: space.md }}>
              <SectionLabel>{live.status === "in_progress" ? "Room" : "Waiting room"}</SectionLabel>
              {live.waiting.length ? live.waiting.map((w) => (
                <View key={w.id} style={styles.person}>
                  <Text style={styles.personName}>{w.name || "Patient"}</Text>
                  <Text style={styles.tag}>Waiting</Text>
                </View>
              )) : <Text style={type.muted}>{live.status === "in_progress" ? "The patient is in the visit." : live.checkedIn ? "The patient checked in but is not on the page right now." : "Nobody is waiting yet."}</Text>}
              {view.can.admit && (live.status !== "in_progress" || live.waiting.length > 0) ? (
                <PrimaryButton label="Let the patient in" disabled={!!problem} busy={busy === "admit"} onPress={() => act("admit", {}, "Patient let in.")} />
              ) : null}
              {view.can.admit && problem && (live.status !== "in_progress" || live.waiting.length > 0) ? <Text style={styles.small}>{problem}</Text> : null}
              {view.can.host ? (
                <PrimaryButton label={v.provider_joined ? "Join the video" : "Enter the room"} variant="ghost" onPress={() => router.push({ pathname: "/telehealth/call/[id]", params: { id } })} />
              ) : null}
            </Card>
          ) : null}

          {/* Identity */}
          <Card style={{ gap: space.sm }}>
            <SectionLabel>Check-in and identity</SectionLabel>
            <Row k="Booked name" v={view.patient.name} />
            <Row k="Typed name" v={live.typedName ? `${live.typedName} · ${nameCheckLabel(live.nameMatch)}` : "Not checked in yet"} tone={live.nameMatch && !live.nameMatch.match ? "warn" : live.nameMatch ? "ok" : undefined} />
            <Row k="Date of birth" v={DOB_LABEL[view.patient.dob]} tone={view.patient.dob === "given_at_join" ? "warn" : undefined} />
            <Row k="Where they are" v={view.checkin?.address || "—"} />
            {view.checkin?.callback ? (
              <Pressable onPress={() => Linking.openURL(`tel:+1${view.checkin!.callback}`)} accessibilityRole="link">
                <Row k="Callback" v={formatUsPhone(view.checkin.callback)} tone="link" />
              </Pressable>
            ) : <Row k="Callback" v="—" />}
            <Row k="Private place" v={view.checkin ? (view.checkin.private_place ? "Yes" : "Not confirmed") : "—"} />
            <Row k="Identity" v={live.identityConfirmed ? `Confirmed${v.identity_confirmed_by ? ` by ${v.identity_confirmed_by}` : ""}` : "Not confirmed"} tone={live.identityConfirmed ? "ok" : "warn"} />
            <Text style={styles.small}>Compare the typed name with the booked name, and ask the patient to say their date of birth on camera before you start.</Text>
            {view.can.confirm && !live.identityConfirmed ? (
              <PrimaryButton label="I confirmed the patient's identity" disabled={!live.checkedIn} busy={busy === "confirm"} onPress={() => act("confirm", {}, "Identity confirmed.")} />
            ) : null}
          </Card>

          {/* Guests and people in the room */}
          {view.options.guests || inRoom.length ? (
            <Card style={{ gap: space.sm }}>
              <SectionLabel>{`People (${live.people.length} of 4 in the room)`}</SectionLabel>
              {inRoom.map((p) => (
                <View key={p.identity} style={styles.person}>
                  <Text style={styles.personName}>{p.name}{p.role === "guest" ? " (guest)" : ""}</Text>
                  <Text style={styles.tag}>{p.inRoom ? "In the call" : "Let in"}</Text>
                  {view.can.host && !closed ? (
                    <View style={{ flexDirection: "row", gap: space.sm }}>
                      <SmallBtn label="Mute" onPress={() => act("mute", { identity: p.identity }, "Muted.")} />
                      <SmallBtn label="Remove" danger onPress={() => Alert.alert(`Remove ${p.name}?`, "They cannot rejoin this visit.", [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => void act("remove", { identity: p.identity }, "Removed.") }])} />
                    </View>
                  ) : null}
                </View>
              ))}
              {(live.guests || []).filter((g) => g.state !== "admitted").map((g) => (
                <View key={g.id} style={styles.person}>
                  <Text style={styles.personName}>{g.name} ({g.relation})</Text>
                  <Text style={styles.tag}>{g.state === "waiting" ? "Waiting" : g.state === "removed" ? "Removed" : "Invited"}</Text>
                  {view.can.admit && guests.some((x) => x.id === g.id) ? (
                    <SmallBtn label="Let in" onPress={() => act("admit-guest", { participant: g.participantId }, "Guest let in.")} />
                  ) : null}
                </View>
              ))}
              {live.status !== "in_progress" && guests.length ? <Text style={styles.small}>Guests join after the patient is let in.</Text> : null}
            </Card>
          ) : null}

          {/* Intake */}
          {"available" in view.intake && view.intake.available ? (
            <Card style={{ gap: space.sm }}>
              <SectionLabel>Intake form</SectionLabel>
              {!view.intake.submitted ? <Text style={type.muted}>Not filled in yet.</Text>
                : view.intake.items.length ? view.intake.items.map((q, i) => (
                  <View key={i} style={{ gap: 2 }}>
                    <Text style={styles.q}>{q.label}</Text>
                    <Text style={type.body}>{q.answer || "—"}</Text>
                  </View>
                )) : <Text style={type.muted}>{"Filled in. Only the visit's provider and the practice owner can read the answers."}</Text>}
            </Card>
          ) : null}

          {/* Chat */}
          {view.options.chat && live.chat ? (
            <Card style={{ gap: space.sm }}>
              <SectionLabel>Waiting room chat</SectionLabel>
              {live.chat.length ? live.chat.slice(-30).map((m) => (
                <View key={m.id} style={[styles.bubble, m.role === "staff" ? styles.bubbleMine : null]}>
                  <Text style={styles.bubbleWho}>{m.role === "staff" ? `You · ${m.name}` : m.name || "Patient"}</Text>
                  <Text style={type.body}>{m.text}</Text>
                </View>
              )) : <Text style={type.muted}>No messages yet.</Text>}
              {!closed ? (
                <View style={styles.chatRow}>
                  <TextInput value={chatText} onChangeText={setChatText} placeholder="Message the patient" placeholderTextColor={colors.textFaint} style={[styles.input, { flex: 1 }]} maxLength={1000} />
                  <SmallBtn label="Send" onPress={async () => { const text = chatText.trim(); if (!text) return; setChatText(""); await act("chat", { text }); }} />
                </View>
              ) : null}
              <Text style={styles.small}>Only send what you would say at the front desk. Messages are kept with the visit.</Text>
            </Card>
          ) : null}

          {/* Visit actions */}
          {view.can.host && (live.status === "in_progress" || live.status === "scheduled" || (closed && live.status !== "cancelled")) ? (
            <Card style={{ gap: space.md }}>
              <SectionLabel>Visit</SectionLabel>
              {!closed && live.status === "in_progress" ? (
                <>
                  <PrimaryButton label={live.locked ? "Unlock the room" : "Lock the room"} variant="ghost" busy={busy === "room-lock"} onPress={() => act("room-lock", { locked: !live.locked }, live.locked ? "Room unlocked." : "Room locked.")} />
                  <PrimaryButton label="End the visit for everyone" variant="danger" busy={busy === "end"} onPress={() => Alert.alert("End the visit?", "Everyone leaves the video call.", [{ text: "Cancel", style: "cancel" }, { text: "End visit", style: "destructive", onPress: () => void act("end", {}, "Visit ended.") }])} />
                </>
              ) : null}
              {!closed && live.status === "scheduled" ? (
                <PrimaryButton
                  label="Mark no-show"
                  variant="danger"
                  disabled={!live.noShow.due}
                  busy={busy === "noshow"}
                  onPress={() => Alert.alert("Mark this visit a no-show?", "The patient did not check in. If no-show texts are on, they get one text to reschedule.", [{ text: "Cancel", style: "cancel" }, { text: "Mark no-show", style: "destructive", onPress: () => void act("noshow", {}, "Marked as a no-show.") }])}
                />
              ) : null}
              {!closed && live.status === "scheduled" && !live.noShow.running ? <Text style={styles.small}>The no-show clock starts when you enter the room: 5 minutes, only while the patient has not checked in.</Text> : null}
              {closed ? <PrimaryButton label="Reopen the visit" variant="ghost" busy={busy === "reopen"} onPress={() => act("reopen", {}, "Visit reopened.")} /> : null}
            </Card>
          ) : null}

          {/* Join link */}
          {view.can.send_link && (view.patient.has_phone || view.patient.has_email) ? (
            <Card style={{ gap: space.sm }}>
              <SectionLabel>Join link</SectionLabel>
              <Text style={type.muted}>Send the patient their link again.</Text>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                {view.patient.has_phone ? <SmallBtn label="Text link" onPress={() => act("send", { text: true }, "Link texted.")} /> : null}
                {view.patient.has_email ? <SmallBtn label="Email link" onPress={() => act("send", { email: true }, "Link emailed.")} /> : null}
              </View>
            </Card>
          ) : null}

          {/* Notes */}
          {view.can.notes ? (
            <Card style={{ gap: space.md }}>
              <SectionLabel>{signed ? "Note (signed and locked)" : "Visit note"}</SectionLabel>
              {signed ? (
                <>
                  {view.note.kind === "free" ? <Text style={type.body}>{view.note.body?.text || ""}</Text> : NOTE_FIELDS.map((f) => (
                    <View key={f.key} style={{ gap: 2 }}>
                      <Text style={styles.q}>{f.label}</Text>
                      <Text style={type.body}>{view.note.body?.[f.key] || "—"}</Text>
                    </View>
                  ))}
                  <Text style={styles.small}>Signed{view.note.signed_by ? ` by ${view.note.signed_by}` : ""}{view.note.signed_at ? ` ${new Date(view.note.signed_at).toLocaleString()}` : ""}. Download the PDF from the portal.</Text>
                  {view.note.addenda.map((a, i) => (
                    <View key={i} style={styles.addendum}><Text style={styles.q}>Addendum · {a.author}</Text><Text style={type.body}>{a.text}</Text></View>
                  ))}
                  <TextInput value={addendum} onChangeText={setAddendum} placeholder="Add an addendum (corrections or late entries)" placeholderTextColor={colors.textFaint} multiline style={[styles.input, styles.area]} />
                  <PrimaryButton label="Add addendum" variant="ghost" disabled={!addendum.trim()} busy={busy === "addendum"} onPress={async () => { const r = await act("addendum", { text: addendum.trim() }, "Addendum added."); if (r) setAddendum(""); }} />
                </>
              ) : (
                <>
                  <View style={styles.segment}>
                    {(["soap", "free"] as const).map((k) => (
                      <Pressable key={k} onPress={() => { noteTouched.current = true; setNoteKind(k); }} style={[styles.segBtn, noteKind === k && styles.segOn]} accessibilityRole="button" accessibilityState={{ selected: noteKind === k }}>
                        <Text style={[styles.segText, noteKind === k && styles.segTextOn]}>{k === "soap" ? "SOAP" : "Free text"}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {noteKind === "free" ? (
                    <TextInput value={note.text || ""} onChangeText={(t) => { noteTouched.current = true; setNote({ ...note, text: t }); }} placeholder="Note" placeholderTextColor={colors.textFaint} multiline style={[styles.input, styles.area]} />
                  ) : NOTE_FIELDS.map((f) => (
                    <View key={f.key} style={{ gap: 4 }}>
                      <Text style={styles.q}>{f.label}</Text>
                      <TextInput value={note[f.key] || ""} onChangeText={(t) => { noteTouched.current = true; setNote({ ...note, [f.key]: t }); }} multiline style={[styles.input, styles.areaSmall]} placeholderTextColor={colors.textFaint} />
                    </View>
                  ))}
                  <PrimaryButton label="Save draft" variant="ghost" busy={busy === "note-save"} onPress={async () => { const r = await act("note-save", { kind: noteKind, ...note }, "Draft saved."); if (r) noteTouched.current = false; }} />
                  <PrimaryButton label="Sign and lock" busy={busy === "note-sign"} onPress={confirmSign} />
                  <Text style={styles.small}>Use made-up details only in demo mode.</Text>
                </>
              )}
            </Card>
          ) : null}

          {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
        </Screen>
        <Toast text={toast} bottom={40} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Row({ k, v, tone }: { k: string; v: string; tone?: "ok" | "warn" | "link" }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.k}>{k}</Text>
      <Text style={[styles.v, tone === "ok" && { color: colors.aqua }, tone === "warn" && { color: colors.danger }, tone === "link" && { color: colors.aqua, textDecorationLine: "underline" }]}>{v}</Text>
    </View>
  );
}

function SmallBtn({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={6} style={({ pressed }) => [styles.small_btn, danger && styles.small_btnDanger, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.small_btnText, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.sm },
  when: { color: colors.text, fontSize: 17, fontWeight: "800" },
  warn: { color: colors.danger, fontWeight: "700" },
  small: { color: colors.textFaint, fontSize: 12.5, lineHeight: 17 },
  person: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border, flexWrap: "wrap" },
  personName: { flex: 1, color: colors.text, fontSize: 15.5, fontWeight: "700" },
  tag: { color: colors.aqua, fontSize: 12, fontWeight: "800" },
  kv: { flexDirection: "row", gap: space.md },
  k: { width: 110, color: colors.textFaint, fontSize: 13.5 },
  v: { flex: 1, color: colors.text, fontSize: 14.5 },
  q: { color: colors.textMuted, fontSize: 12.5, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  bubble: { backgroundColor: colors.surfaceHigh, borderRadius: radius.md, padding: space.sm + 2, alignSelf: "flex-start", maxWidth: "90%" },
  bubbleMine: { alignSelf: "flex-end", backgroundColor: "#0D3150", borderWidth: 1, borderColor: colors.teal },
  bubbleWho: { color: colors.textFaint, fontSize: 11.5, fontWeight: "700", marginBottom: 2 },
  chatRow: { flexDirection: "row", gap: space.sm, alignItems: "center" },
  input: { backgroundColor: colors.surfaceHigh, color: colors.text, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 15.5 },
  area: { minHeight: 110, textAlignVertical: "top" },
  areaSmall: { minHeight: 64, textAlignVertical: "top" },
  addendum: { borderLeftWidth: 3, borderLeftColor: colors.teal, paddingLeft: space.sm, gap: 2 },
  segment: { flexDirection: "row", backgroundColor: colors.surfaceHigh, borderRadius: radius.pill, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: radius.pill, alignItems: "center" },
  segOn: { backgroundColor: colors.teal },
  segText: { color: colors.textMuted, fontWeight: "700" },
  segTextOn: { color: colors.tealInk },
  small_btn: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  small_btnDanger: { borderColor: colors.dangerBorder, backgroundColor: colors.dangerBg },
  small_btnText: { color: colors.text, fontWeight: "800", fontSize: 13.5 },
  error: { color: colors.danger, fontWeight: "700", textAlign: "center" },
});
