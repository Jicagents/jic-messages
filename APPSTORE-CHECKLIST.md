# JIC Reach — App Store and Google Play checklist

Bundle ID / package: `com.jicagents.messages`. Display name: **JIC Reach**.
Version `1.1.0`. iOS `buildNumber` `2`. Android `versionCode` `2`.
The production iOS profile has `autoIncrement: true`, so the first production iOS build may be numbered 3. That is fine: there are no earlier iOS builds.

## Build and submit (Justin runs these)

```bash
eas build --platform ios --profile production
eas submit --platform ios --profile production --latest

eas build --platform android --profile production
eas submit --platform android --profile production --latest
```

## App Store Connect, before submitting for review

1. App name: **JIC Reach**.
2. Subtitle (30 characters max), for example: `Messages from your JIC line`.
3. Privacy Policy URL: `https://jicagents.com/privacy` (public, no login). The in-app Privacy Policy link opens this page.
4. Support URL: `https://jicagents.com/about` (public). `https://jicagents.com/` also works. There is no `/support` page.
5. Screenshots: iPhone with Dynamic Island, large display (6.9"): 1320 × 2868, 1290 × 2796, or 1260 × 2736 portrait. iPad screenshots are not required because this build is iPhone-only (`supportsTablet: false`). It still runs on iPad in iPhone compatibility mode.
6. App Privacy answers, based on what the app actually sends:
   - Contact Info → Email Address: used for App Functionality (sign-in). Linked to the user. Not used for tracking.
   - Identifiers → User ID: App Functionality. Linked. Not tracking.
   - Identifiers → Device ID: the push notification token, App Functionality. Linked. Not tracking.
   - User Content → Other User Content: dispatch notes and message redirects the user writes or sends. App Functionality. Linked. Not tracking.
   - Do not declare tracking. No ads, no analytics SDK, no location, no contacts, no photos, no microphone.
   - Caller names, phone numbers, and message text are shown to the signed-in client. They are collected by the answering service, not typed into the app by the app user. If Apple's form is read broadly, listing Other User Content covers that content.
7. Age rating: the app is a business tool. Answer the questionnaire honestly. It has no unrestricted web access, no user-generated public content, and no purchases. Expect 4+.
8. Export compliance: `ITSAppUsesNonExemptEncryption` is `false`. The app uses only HTTPS provided by the operating system. Answer that it does not use non-exempt encryption.
9. Sign-in required: yes. Provide a demo account that Apple can use. Create it yourself on a non-client test account. Do not use a real client's login.
10. No in-app purchases and no external purchase links.
11. Content rights / business: this is a login-only app for staff of businesses that use JIC Agents. Say so in the review notes.

### Review notes (draft)

JIC Reach is a companion app for businesses that use JIC Agents, an answering service operated by Just Incredible Communications L.L.C. Staff of those businesses sign in with the account their organization already uses for the JIC Agents portal. There is no account creation, no subscription, and no purchase inside the app.

The app shows messages that the JIC receptionist took for that business, lets the user mark a message read, add an internal note, call the caller back, and redirect the message to a teammate. Push notifications alert the user to new messages. Notification text does not include the caller or the message.

The app requires the phone's own unlock (Face ID, Touch ID, or passcode) before messages can be opened.

Demo account:
Email: [the non-client test account Justin creates]
Password: [set by Justin]

Please sign in, open a message, and check Settings → About for the privacy policy.

## Google Play basics

- Store listing name: JIC Reach.
- Privacy policy: `https://jicagents.com/privacy`.
- The production profile builds an app bundle.
- versionCode 2, versionName 1.1.0.
- Release manifest does not request the microphone or draw-over-other-apps. Storage permissions are limited to Android 12 and older.
- Data safety: same categories as the App Privacy answers above. No sale of data, no ads.
- Login-only. Provide the same demo credentials in Play Console app access.
