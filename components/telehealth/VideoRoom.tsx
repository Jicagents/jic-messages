import { StyleSheet, Text, View } from "react-native";
import { PrimaryButton } from "../ui";
import { colors, radius, space, type } from "../../lib/theme";
import type { VideoRoomProps } from "./VideoRoom.types";

/**
 * Web and any build without the LiveKit native module. The phone build uses VideoRoom.native.tsx.
 * Expo Go cannot run the call: it needs the JIC Messages app built with the LiveKit module (EAS build).
 */
export function VideoRoom({ onLeft }: VideoRoomProps) {
  return (
    <View style={styles.box}>
      <Text style={type.h2}>Video runs in the phone app</Text>
      <Text style={type.muted}>This preview cannot open the camera. Install the latest JIC Messages build on your phone, or run the visit from the portal on a computer.</Text>
      <PrimaryButton label="Back to the visit" variant="ghost" onPress={onLeft} />
    </View>
  );
}

export const videoAvailable = false;

const styles = StyleSheet.create({
  box: { margin: space.lg, padding: space.lg, gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
});
