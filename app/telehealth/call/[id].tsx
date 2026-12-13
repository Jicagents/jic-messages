import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { routeParam, SignedOutError } from "../../../lib/messageApi";
import { admitProblem, POLL_MS, waitingGuests, type LiveState, type VisitView } from "../../../lib/telehealth";
import { markActive, setInCall, th, TelehealthApiError, TelehealthLocked, useTelehealthLockEvents } from "../../../lib/telehealthApi";
import { VideoRoom } from "../../../components/telehealth/VideoRoom";
import { PrimaryButton } from "../../../components/ui";
import { colors, radius, space, type } from "../../../lib/theme";

// The video call. The token comes from "enter" only after the server checks this person may host the visit.
// The patient gets their own token only after someone confirms identity and lets them in.
export default function TelehealthCall() {
  const insets = useSafeAreaInsets();
  const id = routeParam(useLocalSearchParams<{ id?: string | string[] }>().id);
  const [conn, setConn] = useState<{ url: string; token: string } | null>(null);
  const [captions, setCaptions] = useState(false);
  const [live, setLive] = useState<LiveState | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const left = useRef(false);
  const leave = useCallback(() => {
    // Hang up and the room's own disconnect both land here; go back only once.
    if (left.current) return;
    left.current = true;
    setInCall(false);
    if (router.canGoBack()) router.back(); else router.replace({ pathname: "/telehealth/[id]", params: { id } });
  }, [id]);

  useTelehealthLockEvents(useCallback(() => { setConn(null); leave(); }, [leave]));

  const fail = useCallback((e: unknown) => {
    if (e instanceof SignedOutError) { router.replace("/"); return; }
    if (e instanceof TelehealthLocked) return;
    setError(e instanceof TelehealthApiError ? e.message : "Network error. Try again.");
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [entered, view] = await Promise.all([th<{ url: string; token: string }>("enter", { visit: id }), th<VisitView>("visit", { visit: id })]);
        if (!alive) return;
        setCaptions(Boolean(view.options.captions));
        setLive(view.live);
        setConn({ url: entered.url, token: entered.token });
        setInCall(true);
      } catch (e) { fail(e); }
    })();
    return () => { alive = false; setInCall(false); };
  }, [id, fail]);

  // A connected call counts as activity, like the portal: ping about once a minute.
  useEffect(() => {
    if (!conn) return;
    const t = setInterval(markActive, 30_000);
    return () => clearInterval(t);
  }, [conn]);

  useEffect(() => {
    const t = setInterval(async () => {
      try { setLive(await th<LiveState>("state", { visit: id }, { poll: true })); } catch (e) { if (!(e instanceof TelehealthApiError)) fail(e); }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [id, fail]);

  async function act(op: string, body: Record<string, unknown> = {}) {
    setBusy(op); setError("");
    try { await th(op, { visit: id, ...body }); setLive(await th<LiveState>("state", { visit: id }, { poll: true })); } catch (e) { fail(e); } finally { setBusy(""); }
  }

  const guests = waitingGuests(live?.guests);
  const patientWaiting = live && live.waiting.length > 0;
  const problem = live ? admitProblem(live) : "";

  return (
    <View style={[styles.page, { paddingTop: insets.top, paddingBottom: insets.bottom }]} onTouchStart={markActive}>
      <View style={styles.bar}>
        <Text style={styles.title} numberOfLines={1}>{live?.bookedName || "Video visit"}</Text>
        {live?.status === "in_progress" ? (
          <PrimaryButton label="End for all" variant="danger" style={styles.endBtn} busy={busy === "end"} onPress={() => Alert.alert("End the visit?", "Everyone leaves the video call.", [{ text: "Cancel", style: "cancel" }, { text: "End visit", style: "destructive", onPress: async () => { await act("end"); leave(); } }])} />
        ) : null}
      </View>
      {patientWaiting ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{live!.waiting[0].name || "The patient"} is waiting.{problem ? ` ${problem}` : ""}</Text>
          {!live!.identityConfirmed && live!.checkedIn ? <PrimaryButton label="Identity confirmed" style={styles.bannerBtn} busy={busy === "confirm"} onPress={() => act("confirm")} /> : null}
          {!problem ? <PrimaryButton label="Let in" style={styles.bannerBtn} busy={busy === "admit"} onPress={() => act("admit")} /> : null}
        </View>
      ) : null}
      {guests.map((g) => (
        <View key={g.id} style={styles.banner}>
          <Text style={styles.bannerText}>Guest waiting: {g.name} ({g.relation})</Text>
          {live?.status === "in_progress" ? <PrimaryButton label="Let in" style={styles.bannerBtn} busy={busy === "admit-guest"} onPress={() => act("admit-guest", { participant: g.participantId })} /> : null}
        </View>
      ))}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {conn ? (
        <VideoRoom url={conn.url} token={conn.token} captions={captions} onLeft={leave} onError={setError} />
      ) : (
        <View style={styles.wait}><Text style={type.muted}>{error ? "" : "Opening the room…"}</Text>{error ? <PrimaryButton label="Back to the visit" variant="ghost" onPress={leave} /> : null}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#020A14" },
  bar: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, backgroundColor: colors.bgDeep },
  title: { flex: 1, color: colors.text, fontSize: 18, fontWeight: "800" },
  endBtn: { minHeight: 40, paddingHorizontal: space.md },
  banner: { flexDirection: "row", alignItems: "center", gap: space.sm, backgroundColor: "#0D3150", borderColor: colors.teal, borderWidth: 1, margin: space.sm, marginBottom: 0, padding: space.sm, borderRadius: radius.md, flexWrap: "wrap" },
  bannerText: { flex: 1, color: colors.text, fontWeight: "700", minWidth: 160 },
  bannerBtn: { minHeight: 40, paddingHorizontal: space.md },
  error: { color: colors.danger, fontWeight: "700", textAlign: "center", padding: space.sm },
  wait: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.lg },
});
