# Telehealth in JIC Messages (providers and front desk)

Patients never use this app. They join on the web at `jicagents.com/v/<code>`. This tab is for the practice's providers
and front desk on their phones. It talks to `POST /api/mobile/telehealth` on the portal (jic-agents-v3 PR #124).

## What is here

- **Telehealth tab.** Shown only when telehealth is on for the practice (`op: status`). Today and the next 7 days, with
  the status, a DEMO tag, ES for Spanish visits, "Checked in and waiting", and "New message". Refreshes every 15 seconds.
  A provider sees their own visits and can switch to all providers.
- **Lock.** The same rules as the portal: two-step sign-in (setup key and "Open in authenticator app" link), a 6-digit
  code, or Continue for front desk without two-step. The unlock is kept in memory only. Telehealth locks after the
  practice's idle time (polls do not count; taps, typing and a connected call do), after 12 hours, when the app is
  closed, and on sign out.
- **Visit screen.** Waiting room (who is waiting), check-in (booked vs typed name, date of birth status, where they are,
  callback, private place), "I confirmed the patient's identity", "Let the patient in", guests (let in after the
  patient), people in the room with Mute and Remove, intake answers, waiting-room chat, lock room, end the visit,
  no-show (after the 5-minute clock), reopen, text or email the link again, and notes (SOAP or free text, save draft,
  sign and lock with a confirm, addenda after signing). Refreshes every 5 seconds.
- **Video call.** LiveKit React Native SDK. Up to 4 tiles, mute, camera on/off, flip camera, captions, leave, and End for
  all. Admit the patient or a guest from a banner while in the call.
  Captions: the app shows captions sent by the patient's and guests' browsers and asks them to start (the same message
  the portal sends). The provider's own speech is not captioned on the phone.

Portal only: PDF export, emergency access, telehealth settings, creating visits and adding demo visits.

## Build

LiveKit needs native code, so **Expo Go cannot run the call**. In Expo Go or on the web preview, the call screen shows
"Video runs in the phone app" and everything else works. Build the app with EAS, the same way as the earlier preview APKs:

```bash
npx eas-cli@latest build --profile preview --platform android
```

The config plugins (`@livekit/react-native-expo-plugin`, `@config-plugins/react-native-webrtc`) add the camera and
microphone permissions and the LiveKit setup during the build. Do not edit `android/` or `ios/` by hand.

## Tests

```bash
npm test          # lib/*.test.ts, including lib/telehealth.test.ts
npx tsc --noEmit
npx expo lint
```

Demo mode only: made-up patients until the secure services are in place.
