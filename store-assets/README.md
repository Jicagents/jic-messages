# Store graphics (JIC Reach)

Reproducible App Store / Google Play graphics made from the **real app UI** running on web with a mocked API.
Nothing here ships in the app. With `JIC_STORE_FIXTURES` unset, `metro.config.js` is the stock Expo config.

All sample data is fictional (a made-up pool company, made-up callers, 555-01xx numbers). No production API is called:
`fixtures.js` answers every `jicagents.com/api/mobile/*` request inside Playwright and aborts any other network request.

## One-time setup (not saved to package.json)
```
npm i --no-save --legacy-peer-deps react-dom@19.3.0 react-native-web@~0.21.4 @expo/metro-runtime@~58.0.17
```
Needs `playwright-core` and Google Chrome (`NODE_PATH=<dir with playwright-core>`; Chrome path is /usr/bin/google-chrome).

## Run
```
JIC_STORE_FIXTURES=1 npx expo export -p web --output-dir <web-export>
node store-assets/serve.js <web-export> 8099 &
node store-assets/capture.js <out>-1179x2556 393 852     # iPhone 6.3" class, 1179 x 2556
node store-assets/capture.js <out>-1206x2622 402 874     # iPhone 6.3" Pro class, 1206 x 2622
node store-assets/compose.js <out> assets/icon.png <final>   # captioned screenshots + 3840 x 1646 header
node store-assets/record-preview.js <final>/preview-886x1920.mp4  # 886 x 1920 walkthrough (needs ffmpeg)
```

`shims/` replace native-only modules (secure store, local auth, notifications, audio, safe-area insets) with browser stand-ins, only in fixture mode.
