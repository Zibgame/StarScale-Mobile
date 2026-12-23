# StarScale Mobile

Native Android and iOS app for StarScale (React Native, Expo, TypeScript, Expo Router). The website and the backend stay in the StarScale repository.

## What it does
- **What the site does and what the phone does**: `docs/WEB_AND_PHONE.md`, updated with each feature.
- **Pages**: `app/(tabs)`; the bar at the bottom shows the ones chosen in Settings, `lib/places.ts` lists them all.
- **Home and Insights**: `components/stage.tsx` (figures) and `components/chart.tsx` (the curve). Moving pictures go through `components/shader.tsx`:
  drawn by the graphics chip, stopped off screen and when motion is off. Never a web view.
- **Settings**: kept on the account by the server, so an assistant can change them (`lib/prefs.tsx`, `lib/settings-rules.ts`).
- **Sounds**: original, made by `node scripts/make-tones.mjs` into `assets/tones`; the app installs them on the phone when they are chosen.
- **Texts**: English in the code, five translations in `lib/i18n*.ts`. `node scripts/check-texts.mjs` lists what is missing.
- **Demo**: `EXPO_PUBLIC_DEMO=1` answers with invented data (`lib/demo.ts`), to look at the screens without an account.
- Everything goes through `/api/mobile/v1` of the StarScale repository. The phone never talks to Etsy itself.
- JavaScript-only changes reach the phone with `infra/publish-mobile-update.mjs` of the StarScale repository.

## Run and build
```bash
npm install
npx expo start          # development, needs Metro
```
Standalone APK (needs JDK 17 and the Android SDK):
```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease   # then sign it with the app's own keystore (kept out of Git)
```

On the owner's Windows machine, build, sign with the existing release key and update a connected Android over USB:

```powershell
./scripts/install-android-usb.ps1
```

With more than one device, pass `-Device` with its ADB serial. Use `-SkipBuild` to install the APK already built in this checkout. The installer uses `adb install -r` so the paired account and settings stay on the phone.

The Android sound picker keeps its file on the device. Saved sounds can be assigned globally or per shop, and Android uses the matching notification channel. The native picker support and launcher or notification icon resources require a signed APK update. Later JavaScript-only changes for the same runtime still use the existing signed OTA workflow.
