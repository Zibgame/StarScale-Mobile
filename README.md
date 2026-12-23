# StarScale Mobile

Native Android and iOS app for StarScale (React Native, Expo, TypeScript, Expo Router). The website and the backend stay in the StarScale repository.

## What it does
- **Today**, **Tools** and **Settings** tabs; the active shop and the notification history on top.
- **Product ideas** (`app/ideas.tsx`, `app/idea.tsx`): search, scroll, save. The saved lists are those of the web account, one per shop.
- **StarFlow** (`app/flows.tsx`, `app/flow.tsx`): launch a flow from a product, follow it, stop it, try it again, answer it.
- **Create a listing** (`app/create.tsx`, `app/listing.tsx`): a design and a template become an Etsy draft; publishing asks first.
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
