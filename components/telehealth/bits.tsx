import { StyleSheet, Text, View } from "react-native";
import { statusLabel, type VisitStatus } from "../../lib/telehealth";
import { colors, radius, space } from "../../lib/theme";

export function DemoBanner() {
  return (
    <View style={styles.demo} accessibilityRole="text">
      <Text style={styles.demoText}><Text style={{ fontWeight: "800" }}>Demo mode.</Text> Use made-up patients only. Real patient details must not be entered until the secure services are in place.</Text>
    </View>
  );
}

const TONE: Record<string, { bg: string; fg: string }> = {
  scheduled: { bg: "rgba(169,190,211,0.16)", fg: colors.textMuted },
  waiting: { bg: "rgba(0,199,199,0.2)", fg: colors.aqua },
  in_progress: { bg: "rgba(70,226,221,0.28)", fg: colors.white },
  ended: { bg: "rgba(115,144,172,0.18)", fg: colors.textFaint },
  no_show: { bg: colors.dangerBg, fg: colors.danger },
  cancelled: { bg: "rgba(115,144,172,0.18)", fg: colors.textFaint },
};

export function StatusPill({ status }: { status: VisitStatus | string }) {
  const tone = TONE[status] || TONE.scheduled;
  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Text style={[styles.pillText, { color: tone.fg }]}>{statusLabel(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  demo: { backgroundColor: "#fff5d6", borderColor: "#f0d27a", borderWidth: 1, borderRadius: radius.md, padding: space.md },
  demoText: { color: "#5a4300", fontSize: 13.5, lineHeight: 19 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  pillText: { fontSize: 12, fontWeight: "800" },
});
