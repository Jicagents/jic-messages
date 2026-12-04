# JIC Messages — App Store Checklist

Once Apple Developer account is active:

1. Link Apple account / App Store Connect API key in EAS:
   ```bash
   eas credentials
   ```
2. Create the app record in App Store Connect (bundle ID: `com.jicagents.messages`).
3. Build:
   ```bash
   eas build --platform ios --profile production
   ```
4. Submit:
   ```bash
   eas submit --platform ios --latest
   ```
5. Fill App Store Connect listing (description, screenshots, keywords, privacy policy).
6. Submit for review.

No in-app purchases required for this app.
