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
Standalone APK (needs JDK 17 and the Android SDK, none on the owner's PC yet):
```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease   # then sign it with the app's own keystore (kept out of Git)
```
