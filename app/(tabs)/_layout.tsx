import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { authorizedFetch } from "../../lib/messageApi";
import { smsInboxEnabled } from "../../lib/smsInbox";
import { telehealthEnabled } from "../../lib/telehealth";
import { th } from "../../lib/telehealthApi";
import { colors } from "../../lib/theme";

// Bottom navigation: Messages and Settings, plus Texts for profiles the server marks as text-inbox owners,
// and Telehealth when the practice has video visits turned on.
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const [showTexts, setShowTexts] = useState(false);
  const [showTelehealth, setShowTelehealth] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let cancel = false;
      authorizedFetch("https://jicagents.com/api/mobile/me")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => { if (!cancel) setShowTexts(smsInboxEnabled(data?.me)); })
        .catch(() => {});
      th("status")
        .then((data) => { if (!cancel) setShowTelehealth(telehealthEnabled(data)); })
        .catch(() => {});
      return () => { cancel = true; };
    }, []),
  );
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.aqua,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.bgDeep,
          borderTopColor: colors.border,
          height: 62 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 12.5, fontWeight: "700" },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="inbox"
        options={{ title: "Messages", tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>✉</Text> }}
      />
      <Tabs.Screen
        name="texts"
        options={{ title: "Texts", href: showTexts ? undefined : null, tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>💬</Text> }}
      />
      <Tabs.Screen
        name="telehealth"
        options={{ title: "Telehealth", href: showTelehealth ? undefined : null, tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>🎥</Text> }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: "Settings", tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>⚙</Text> }}
      />
    </Tabs>
  );
}
