# StarScale Mobile

Native Android and iOS app for StarScale (React Native, Expo, TypeScript, Expo Router). The website and the backend stay in the StarScale repository.

## State (first milestone)
- Three tabs: **Today**, **Tools**, **Settings**; the active shop and the notification history (bell) on top; the screen restarts clean when the shop changes.
- Theme (System / Light / Dark) and language (English source, French translated; the other four come from the web catalog next), remembered on the phone.
- **Demo data only**, clearly marked: nothing is read from a real shop yet.
- Not done yet: Clerk sign-in, the `/api/mobile/v1` backend, AI Listings / Sheet Sync / CleanDrop screens, push notifications (FCM, Etsy `order.paid` webhook, tracking watcher), the `expo-gl` header, `expo-updates`, the Android widget.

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
