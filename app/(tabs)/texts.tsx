import { useCallback, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { authorizedFetch, SignedOutError } from "../../lib/messageApi";
import { smsThreadsUrl, threadTitle, type SmsThread } from "../../lib/smsInbox";
import { formatUsPhone } from "../../lib/phone";
import { Avatar, ScreenHeader } from "../../components/ui";
import { colors, radius, space } from "../../lib/theme";

// Texts sent to the toll-free number. Only profiles on the server's owner list can open this tab.
export default function Texts() {
  const [threads, setThreads] = useState<SmsThread[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await authorizedFetch(smsThreadsUrl());
      if (res.status === 401) return router.replace("/");
      if (res.ok) {
        const data = await res.json();
        setThreads(Array.isArray(data?.threads) ? data.threads : []);
        setError("");
      } else if (res.status === 403) {
        setError("Text messages are not turned on for your profile.");
      } else {
        setError("Could not load texts. Pull down to try again.");
      }
    } catch (e) {
      if (e instanceof SignedOutError) return router.replace("/");
      setError("Network error. Pull down to try again.");
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const unread = threads.reduce((sum, t) => sum + t.unread, 0);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Texts"
        right={unread > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{unread} unread</Text></View> : null}
      />
      <FlatList
        data={threads}
        keyExtractor={(t) => t.id}
        refreshing={refreshing}
        onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const title = threadTitle(item, formatUsPhone);
          return (
            <Pressable
              style={({ pressed }) => [styles.card, item.unread > 0 && styles.cardUnread, pressed && { opacity: 0.85 }]}
              onPress={() => router.push({ pathname: "/sms/[id]", params: { id: item.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${item.unread > 0 ? "Unread. " : ""}${title}. ${item.last_preview}`}
            >
              <Avatar name={title} size={44} />
              <View style={styles.content}>
                <View style={styles.row}>
                  <Text style={[styles.name, item.unread > 0 && styles.nameUnread]} numberOfLines={1}>{title}</Text>
                  <Text style={styles.time}>{formatTime(item.last_message_at)}</Text>
                </View>
                <Text style={styles.preview} numberOfLines={2}>{item.last_preview}</Text>
                {item.opted_out ? <Text style={styles.stopped}>REPLIED STOP</Text> : null}
              </View>
              {item.unread > 0 ? <View style={styles.dot}><Text style={styles.dotText}>{item.unread}</Text></View> : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>{!loaded ? "Loading…" : error || "No texts yet. Texts to 855-521-2255 will show up here."}</Text>}
      />
    </View>
  );
}

function formatTime(d: string) {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  badge: { backgroundColor: colors.teal, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { color: colors.tealInk, fontSize: 12.5, fontWeight: "800" },
  list: { padding: space.lg, paddingBottom: 40, gap: space.md },
  card: { flexDirection: "row", gap: space.md, backgroundColor: colors.surface, padding: space.md + 2, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  cardUnread: { borderColor: colors.teal, backgroundColor: "#0D3150" },
  content: { flex: 1 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.sm },
  name: { flex: 1, fontSize: 16, fontWeight: "600", color: colors.text },
  nameUnread: { fontWeight: "800" },
  time: { color: colors.textFaint, fontSize: 12.5 },
  preview: { color: colors.textMuted, fontSize: 14, lineHeight: 19, marginTop: 4 },
  stopped: { color: colors.danger, fontWeight: "800", fontSize: 11.5, letterSpacing: 0.8, marginTop: 6 },
  dot: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: colors.teal, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  dotText: { color: colors.tealInk, fontWeight: "800", fontSize: 12 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40, fontSize: 15, paddingHorizontal: space.lg },
});
