import { useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, Text, TextInput } from "react-native";
import { Card, PrimaryButton, SectionLabel } from "../ui";
import { cleanCode, gateReason, gateStep, groupKey, type Gate, type Status } from "../../lib/telehealth";
import { setIdleMinutes, setPracticeZone, setTelehealthSession, th, TelehealthApiError } from "../../lib/telehealthApi";
import { colors, radius, space, type } from "../../lib/theme";

/**
 * The telehealth lock, the same rules as the portal: set up two-step sign-in, enter the 6-digit code, or (front desk
 * without two-step) just Continue. Shows no patient details.
 */
export function TelehealthGate({ onUnlocked, initial }: { onUnlocked: () => void; initial?: Gate | null }) {
  const [gate, setGate] = useState<Gate | null>(initial ?? null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = useRef(onUnlocked);
  useEffect(() => { done.current = onUnlocked; }, [onUnlocked]);

  useEffect(() => {
    let alive = true;
    th<Status>("status")
      .then((s) => {
        if (!alive) return;
        if (!s.enabled) { setError("Telehealth is not turned on for this account."); return; }
        setIdleMinutes(s.lock.idleMinutes);
        setPracticeZone(s.zone);
        setGate(s.gate);
        if (s.gate.ok) done.current();
      })
      .catch((e) => { if (alive) setError(e instanceof TelehealthApiError ? e.message : "Could not reach JIC. Check your connection."); });
    return () => { alive = false; };
  }, []);

  const step = gateStep(gate);

  async function startSetup() {
    setBusy(true); setError("");
    try {
      const r = await th<{ setupKey: string; setupLink: string }>("mfa-start");
      setGate({ ok: false, reason: "no_session", needsEnroll: true, mfaRequired: true, enrolled: false, setupKey: r.setupKey, setupLink: r.setupLink });
    } catch (e) {
      setError(e instanceof TelehealthApiError ? e.message : "Could not start setup.");
    } finally { setBusy(false); }
  }

  async function unlock() {
    const needsCode = step === "code" || step === "finish_enroll";
    const c = cleanCode(code);
    if (needsCode && c.length !== 6) return setError("Enter the 6-digit code from your authenticator app.");
    setBusy(true); setError("");
    try {
      const r = await th<{ session: string }>("unlock", needsCode ? { code: c } : {});
      setTelehealthSession(r.session);
      setCode("");
      done.current();
    } catch (e) {
      setError(e instanceof TelehealthApiError ? e.message : "Could not unlock. Try again.");
    } finally { setBusy(false); }
  }

  if (!gate) {
    return <Card><Text style={type.muted}>{error || "Checking telehealth…"}</Text></Card>;
  }

  const codeBox = (
    <TextInput
      value={code}
      onChangeText={(t) => setCode(t.replace(/[^\d ]/g, "").slice(0, 7))}
      placeholder="123 456"
      placeholderTextColor={colors.textFaint}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      maxLength={7}
      style={styles.code}
      accessibilityLabel="6-digit code"
      onSubmitEditing={unlock}
    />
  );

  return (
    <Card style={{ gap: space.md }}>
      <SectionLabel>Telehealth is locked</SectionLabel>
      <Text style={type.body}>{gateReason(gate)}</Text>
      {step === "enroll" ? (
        <>
          <Text style={type.muted}>Telehealth needs a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy) each time you unlock it.</Text>
          <PrimaryButton label="Set up two-step sign-in" onPress={startSetup} busy={busy} />
        </>
      ) : null}
      {step === "finish_enroll" && gate && !gate.ok ? (
        <>
          <Text style={type.muted}>{'1. Add an account in your authenticator app. Tap the button below, or choose "enter a setup key" and type:'}</Text>
          <Text selectable style={styles.key} accessibilityLabel="Setup key">{groupKey(gate.setupKey || "")}</Text>
          {gate.setupLink ? <PrimaryButton label="Open in authenticator app" variant="ghost" onPress={() => { Linking.openURL(gate.setupLink!).catch(() => setError("No authenticator app opened. Type the key instead.")); }} /> : null}
          <Text style={type.muted}>2. Enter the 6-digit code it shows.</Text>
          {codeBox}
          <PrimaryButton label="Finish setup and unlock" onPress={unlock} busy={busy} />
          <Text style={styles.small}>Keep this key private. If you lose your phone, the practice owner or JIC can reset it.</Text>
        </>
      ) : null}
      {step === "code" ? (
        <>
          <Text style={type.muted}>Enter the 6-digit code from your authenticator app.</Text>
          {codeBox}
          <PrimaryButton label="Unlock" onPress={unlock} busy={busy} />
        </>
      ) : null}
      {step === "continue" ? <PrimaryButton label="Continue" onPress={unlock} busy={busy} /> : null}
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  code: { backgroundColor: colors.surfaceHigh, color: colors.text, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: space.lg, paddingVertical: 14, fontSize: 24, letterSpacing: 6, textAlign: "center" },
  key: { fontFamily: "monospace", fontSize: 17, letterSpacing: 1, color: colors.aqua, backgroundColor: colors.surfaceHigh, borderRadius: radius.sm, padding: space.md },
  small: { color: colors.textFaint, fontSize: 12.5 },
  error: { color: colors.danger, fontWeight: "700" },
});
