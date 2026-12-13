import { useCallback, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SignedOutError } from "../../lib/messageApi";
import { formatWhen, needsAttention, SCHEDULE_POLL_MS, sortSchedule, statusLabel, isClosed, type ScheduleVisit, type Status } from "../../lib/telehealth";
import { hasTelehealthSession, markActive, setIdleMinutes, setPracticeZone, th, TelehealthApiError, TelehealthLocked, useIdleWatch, useTelehealthLockEvents } from "../../lib/telehealthApi";
import { ScreenHeader } from "../../components/ui";
import { TelehealthGate } from "../../components/telehealth/TelehealthGate";
import { DemoBanner, StatusPill } from "../../components/telehealth/bits";
import { colors, radius, space, type } from "../../lib/theme";

// Video visits for providers and front desk. Patients join on the web; this is the provider's schedule and waiting room.
export default function Telehealth() {
  const [status, setStatus] = useState<Status | null>(null);
  const [locked, setLocked] = useState(false);
  const [visits, setVisits] = useState<ScheduleVisit[]>([]);
  const [all, setAll] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const allRef = useRef(false);

  useTelehealthLockEvents(useCallback(() => { setLocked(true); setVisits([]); }, []));
  useIdleWatch(!locked);

  const loadSchedule = useCallback(async (poll: boolean) => {
    try {
      const r = await th<{ visits: ScheduleVisit[]; zone: string }>("schedule", { all: allRef.current }, { poll });
      setVisits(sortSchedule(r.visits || []));
      setError("");
    } catch (e) {
      if (e instanceof SignedOutError) return router.replace("/");
      if (e instanceof TelehealthLocked) return;
      setError(e instanceof TelehealthApiError ? e.message : "Network error. Pull down to try again.");
    } finally {
      setLoaded(true);
    }
  }, []);

  const start = useCallback(async () => {
    try {
      const s = await th<Status>("status");
      setStatus(s);
      if (!s.enabled) return setLoaded(true);
      setIdleMinutes(s.lock.idleMinutes);
      setPracticeZone(s.zone);
      if (!s.gate.ok && !hasTelehealthSession()) { setLocked(true); return; }
      setLocked(false);
      await loadSchedule(false);
    } catch (e) {
      if (e instanceof SignedOutError) return router.replace("/");
      setError("Could not reach JIC. Pull down to try again.");
      setLoaded(true);
    }
  }, [loadSchedule]);

  useFocusEffect(useCallback(() => {
    void start();
    const id = setInterval(() => { if (!locked) void loadSchedule(true); }, SCHEDULE_POLL_MS);
    return () => clearInterval(id);
  }, [start, loadSchedule, locked]));

  const zone = status?.enabled ? status.zone : "America/Denver";
  const waiting = visits.filter((v) => v.status === "waiting").length;
  const isProvider = status?.enabled && status.role === "provider";

  return (
    <View style={styles.container} onTouchStart={markActive}>
      <ScreenHeader
        title="Telehealth"
        right={waiting > 0 && !locked ? <View style={styles.badge}><Text style={styles.badgeText}>{waiting} waiting</Text></View> : null}
      />
      {status?.enabled === false ? (
        <Text style={styles.empty}>Telehealth is not turned on for your practice. Ask JIC Agents to turn it on.</Text>
      ) : locked ? (
        <View style={styles.list}>
          {status?.demo ? <DemoBanner /> : null}
          <TelehealthGate initial={status?.enabled ? status.gate : null} onUnlocked={() => { setLocked(false); void loadSchedule(false); }} />
        </View>
      ) : (
        <FlatList
          data={visits}
          keyExtractor={(v) => v.id}
          refreshing={refreshing}
          onRefresh={async () => { setRefreshing(true); await loadSchedule(false); setRefreshing(false); }}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={{ gap: space.md }}>
              {status?.demo ? <DemoBanner /> : null}
              <View style={styles.rowBetween}>
                <Text style={type.label}>Today and the next 7 days</Text>
                {isProvider ? (
                  <Pressable onPress={() => { const next = !allRef.current; allRef.current = next; setAll(next); void loadSchedule(false); }} accessibilityRole="button" hitSlop={8}>
                    <Text style={styles.link}>{all ? "Show my visits" : "Show all providers"}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const hot = needsAttention(item);
            return (
              <Pressable
                style={({ pressed }) => [styles.card, hot && styles.cardHot, isClosed(item.status) && styles.cardClosed, pressed && { opacity: 0.85 }]}
                onPress={() => router.push({ pathname: "/telehealth/[id]", params: { id: item.id } })}
                accessibilityRole="button"
                accessibilityLabel={`${item.patient_name}. ${formatWhen(item.scheduled_at, zone)}. ${statusLabel(item.status)}`}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.time}>{item.on_demand ? "On-demand" : formatWhen(item.scheduled_at, zone)}</Text>
                  <StatusPill status={item.status} />
                </View>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>{item.patient_name}</Text>
                  {item.demo ? <Text style={styles.chip}>DEMO</Text> : null}
                  {item.language === "es" ? <Text style={[styles.chip, styles.chipEs]}>ES</Text> : null}
                </View>
                <Text style={styles.meta} numberOfLines={1}>{[item.visit_type, item.provider_name].filter(Boolean).join(" · ")}</Text>
                {item.new_message ? <Text style={styles.flag}>New message from the waiting room</Text> : item.status === "waiting" ? <Text style={styles.flag}>Checked in and waiting</Text> : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={<Text style={styles.empty}>{!loaded ? "Loading…" : error || "No video visits today or in the next 7 days. Add demo visits from the portal (Operations → Telehealth)."}</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  badge: { backgroundColor: colors.teal, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { color: colors.tealInk, fontSize: 12.5, fontWeight: "800" },
  list: { padding: space.lg, paddingBottom: 40, gap: space.md },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.sm },
  link: { color: colors.aqua, fontWeight: "700", fontSize: 13.5 },
  card: { backgroundColor: colors.surface, padding: space.md + 2, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, gap: 6 },
  cardHot: { borderColor: colors.teal, backgroundColor: "#0D3150" },
  cardClosed: { opacity: 0.6 },
  time: { color: colors.textMuted, fontSize: 13.5, fontWeight: "700" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  name: { flexShrink: 1, fontSize: 17, fontWeight: "700", color: colors.text },
  chip: { fontSize: 10.5, fontWeight: "800", color: "#5a4300", backgroundColor: "#fff5d6", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, overflow: "hidden" },
  chipEs: { color: "#174a7c", backgroundColor: "#e8f3ff" },
  meta: { color: colors.textFaint, fontSize: 13.5 },
  flag: { color: colors.aqua, fontWeight: "800", fontSize: 13 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40, fontSize: 15, paddingHorizontal: space.lg },
});
