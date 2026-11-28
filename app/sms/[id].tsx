import { useCallback, useRef, useState } from "react";
import { View, Text, FlatList, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { authorizedFetch, routeParam, SignedOutError } from "../../lib/messageApi";
import { MAX_REPLY, replyProblem, smsReplyUrl, smsThreadUrl, threadTitle, type SmsMessage } from "../../lib/smsInbox";
import { formatUsPhone } from "../../lib/phone";
import { PrimaryButton, ScreenHeader } from "../../components/ui";
import { colors, radius, space } from "../../lib/theme";

type Thread = { id: string; contact_number: string; contact_name: string | null; opted_out: boolean };

// One text conversation with a reply box. Opening it marks the person's texts read.
export default function SmsThread() {
  const insets = useSafeAreaInsets();
  const id = routeParam(useLocalSearchParams<{ id?: string | string[] }>().id);
  const [thread, setThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<SmsMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const list = useRef<FlatList<SmsMessage>>(null);

  const load = useCallback(async () => {
    try {
      const res = await authorizedFetch(smsThreadUrl(id));
      if (res.status === 401) return router.replace("/");
      if (res.ok) {
        const data = await res.json();
        setThread(data.thread);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setError("");
      } else {
        setError(res.status === 404 ? "Conversation not found." : "Could not load this conversation.");
      }
    } catch (e) {
      if (e instanceof SignedOutError) return router.replace("/");
      setError("Network error.");
    } finally {
      setLoaded(true);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function send() {
    const problem = replyProblem(text, thread?.opted_out === true);
    if (problem) return setError(problem);
    setSending(true);
    setError("");
    try {
      const res = await authorizedFetch(smsReplyUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thread_id: id, body: text.trim() }),
      });
      if (res.status === 401) return router.replace("/");
      if (res.ok) {
        setText("");
        await load();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(typeof data?.error === "string" ? data.error : "The text could not be sent.");
        if (data?.opted_out) await load();
      }
    } catch (e) {
      if (e instanceof SignedOutError) return router.replace("/");
      setError("Network error. Your text was not sent.");
    } finally {
      setSending(false);
    }
  }

  const title = thread ? threadTitle(thread, formatUsPhone) : "Text";
  const blocked = thread?.opted_out === true;

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenHeader title={title} back />
      <FlatList
        ref={list}
        style={{ flex: 1 }}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => {
          const mine = item.direction === "out";
          return (
            <View style={[styles.bubbleRow, mine && { justifyContent: "flex-end" }]}>
              <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <Text style={[styles.body, mine && { color: colors.tealInk }]}>{item.body}</Text>
                <Text style={[styles.meta, mine && { color: colors.tealInk }]}>
                  {formatStamp(item.created_at)}{item.status === "failed" ? " · not sent" : ""}
                </Text>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>{!loaded ? "Loading…" : "No messages."}</Text>}
      />
      {blocked ? <Text style={styles.stopped}>This number replied STOP, so you cannot text it. They can text START to opt back in.</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder={blocked ? "Replies are blocked" : "Reply from 855-521-2255"}
          placeholderTextColor={colors.textFaint}
          multiline
          maxLength={MAX_REPLY}
          editable={!blocked && !sending}
        />
        <PrimaryButton label="Send" onPress={send} busy={sending} disabled={blocked || !text.trim()} style={styles.sendBtn} />
      </View>
    </KeyboardAvoidingView>
  );
}

function formatStamp(d: string) {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { padding: space.lg, gap: space.sm },
  bubbleRow: { flexDirection: "row" },
  bubble: { maxWidth: "82%", borderRadius: radius.lg, paddingVertical: space.sm + 2, paddingHorizontal: space.md + 2 },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  mine: { backgroundColor: colors.teal },
  body: { color: colors.text, fontSize: 15.5, lineHeight: 21 },
  meta: { color: colors.textFaint, fontSize: 11.5, marginTop: 4 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40, fontSize: 15 },
  stopped: { color: colors.danger, fontSize: 13.5, paddingHorizontal: space.lg, paddingTop: space.sm },
  error: { color: colors.danger, fontSize: 14, paddingHorizontal: space.lg, paddingTop: space.sm },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bgDeep },
  input: { flex: 1, maxHeight: 120, minHeight: 48, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, color: colors.text, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 15.5 },
  sendBtn: { minHeight: 48, paddingHorizontal: space.lg },
});
