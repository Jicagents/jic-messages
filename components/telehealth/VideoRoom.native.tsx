import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Track, type LocalVideoTrack } from "livekit-client";
import { Avatar, PrimaryButton } from "../ui";
import { CAPTIONS_ON_MESSAGE, captionFromData, MAX_IN_ROOM, tileGrid } from "../../lib/telehealth";
import { colors, radius, space, type } from "../../lib/theme";
import type { VideoRoomProps } from "./VideoRoom.types";

// The LiveKit native module is only in the JIC Messages build (EAS). If it is missing (Expo Go), fall back cleanly.
/* eslint-disable @typescript-eslint/no-require-imports */
let LK: typeof import("@livekit/react-native") | null = null;
try {
  LK = require("@livekit/react-native");
  LK!.registerGlobals();
} catch {
  LK = null;
}
/* eslint-enable @typescript-eslint/no-require-imports */

export const videoAvailable = LK !== null;

export function VideoRoom(props: VideoRoomProps) {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!LK) return;
    let live = true;
    LK.AudioSession.startAudioSession().catch(() => {}).finally(() => { if (live) setStarted(true); });
    return () => { live = false; LK?.AudioSession.stopAudioSession().catch(() => {}); };
  }, []);

  if (!LK) {
    return (
      <View style={styles.fallback}>
        <Text style={type.h2}>Video needs the JIC Messages build</Text>
        <Text style={type.muted}>This copy of the app was opened without the video module (for example in Expo Go). Install the latest JIC Messages build, or run the visit from the portal.</Text>
        <PrimaryButton label="Back to the visit" variant="ghost" onPress={props.onLeft} />
      </View>
    );
  }
  if (!started) return <View style={styles.fill}><Text style={[type.muted, { textAlign: "center", marginTop: 40 }]}>Starting audio…</Text></View>;
  const Room = LK.LiveKitRoom;
  return (
    <Room
      serverUrl={props.url}
      token={props.token}
      connect
      audio
      video
      options={{ adaptiveStream: true, dynacast: true }}
      onDisconnected={props.onLeft}
      onError={(e: Error) => props.onError(e?.message || "The video connection failed.")}
    >
      <Inner {...props} />
    </Room>
  );
}

function Inner({ captions, onLeft }: VideoRoomProps) {
  const lk = LK!;
  const room = lk.useRoomContext();
  const tracks = lk.useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], { onlySubscribed: false });
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = lk.useLocalParticipant();
  const [front, setFront] = useState(true);
  const [ccOn, setCcOn] = useState(false);
  const [caption, setCaption] = useState("");
  const ccTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ccOnRef = useRef(false);
  useEffect(() => { ccOnRef.current = ccOn; }, [ccOn]);

  const onCaption = useCallback((msg: { payload: Uint8Array; from?: { name?: string; identity?: string } }) => {
    if (!ccOnRef.current) return;
    const text = captionFromData(msg.payload, "captions");
    if (!text) return;
    setCaption(`${msg.from?.name ? `${msg.from.name}: ` : ""}${text}`);
    if (ccTimer.current) clearTimeout(ccTimer.current);
    ccTimer.current = setTimeout(() => setCaption(""), 6000);
  }, []);
  const { send } = lk.useDataChannel("captions", onCaption);

  const toggleCaptions = () => {
    const next = !ccOn;
    setCcOn(next);
    if (next) {
      // The same message the portal sends: the patient's and guests' browsers start captioning their speech.
      try { void send(new TextEncoder().encode(CAPTIONS_ON_MESSAGE), { reliable: true }); } catch { /* not connected yet */ }
    } else setCaption("");
  };

  const flip = async () => {
    const pub = localParticipant.getTrackPublication(Track.Source.Camera);
    const track = pub?.track as LocalVideoTrack | undefined;
    if (!track) return;
    try {
      await track.restartTrack({ facingMode: front ? "environment" : "user" });
      setFront(!front);
    } catch {
      try { (track.mediaStreamTrack as unknown as { _switchCamera?: () => void })._switchCamera?.(); setFront(!front); } catch { /* keep the current camera */ }
    }
  };

  const shown = tracks.slice(0, MAX_IN_ROOM);
  const grid = tileGrid(shown.length);

  return (
    <View style={styles.fill}>
      <View style={[styles.grid, { flexDirection: grid.columns === 1 ? "column" : "row" }]}>
        {shown.map((t) => {
          const mine = t.participant.isLocal;
          const name = mine ? "You" : t.participant.name || t.participant.identity;
          const hasVideo = lk.isTrackReference(t) && !t.publication?.isMuted;
          return (
            <View key={`${t.participant.identity}-${t.source}`} style={[styles.tile, grid.columns === 2 ? styles.tileHalf : styles.tileFull]}>
              {hasVideo ? (
                <lk.VideoTrack trackRef={t as never} style={styles.video} objectFit="cover" mirror={mine && front} zOrder={mine ? 1 : 0} />
              ) : (
                <View style={styles.noVideo}><Avatar name={name} size={64} /></View>
              )}
              <Text style={styles.label} numberOfLines={1}>{name}</Text>
            </View>
          );
        })}
      </View>
      {ccOn ? (
        <View style={styles.cc} accessibilityLiveRegion="polite">
          <Text style={styles.ccText}>{caption || "Captions on. Text from the patient's and guests' devices shows here and is never saved."}</Text>
        </View>
      ) : null}
      <View style={styles.controls}>
        <Ctl label={isMicrophoneEnabled ? "Mute" : "Unmute"} on={!isMicrophoneEnabled} onPress={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)} />
        <Ctl label={isCameraEnabled ? "Camera off" : "Camera on"} on={!isCameraEnabled} onPress={() => localParticipant.setCameraEnabled(!isCameraEnabled)} />
        <Ctl label="Flip" onPress={flip} />
        {captions ? <Ctl label={ccOn ? "Hide CC" : "Captions"} on={ccOn} onPress={toggleCaptions} /> : null}
        <Ctl label="Leave" danger onPress={() => { void room.disconnect(); onLeft(); }} />
      </View>
    </View>
  );
}

function Ctl({ label, onPress, on, danger }: { label: string; onPress: () => void; on?: boolean; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!on }} style={({ pressed }) => [styles.ctl, on && styles.ctlOn, danger && styles.ctlDanger, pressed && { opacity: 0.8 }]}>
      <Text style={[styles.ctlText, danger && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#020A14" },
  fallback: { margin: space.lg, padding: space.lg, gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  grid: { flex: 1, flexWrap: "wrap", padding: 4, gap: 4 },
  tile: { borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.bgDeep },
  tileFull: { flex: 1, width: "100%" },
  tileHalf: { width: "49%", height: "49%" },
  video: { flex: 1 },
  noVideo: { flex: 1, alignItems: "center", justifyContent: "center" },
  label: { position: "absolute", left: 8, bottom: 8, backgroundColor: "rgba(0,0,0,0.6)", color: colors.white, fontSize: 12.5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, maxWidth: "85%" },
  cc: { position: "absolute", left: space.md, right: space.md, bottom: 96, backgroundColor: "rgba(0,0,0,0.75)", borderRadius: radius.md, padding: space.md },
  ccText: { color: colors.white, fontSize: 16, lineHeight: 22 },
  controls: { flexDirection: "row", justifyContent: "space-around", paddingVertical: space.md, paddingHorizontal: space.sm, backgroundColor: colors.bgDeep, gap: 6 },
  ctl: { flex: 1, minHeight: 52, borderRadius: radius.md, backgroundColor: colors.surfaceHigh, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  ctlOn: { backgroundColor: colors.teal },
  ctlDanger: { backgroundColor: "#D64545" },
  ctlText: { color: colors.text, fontWeight: "800", fontSize: 13 },
});
