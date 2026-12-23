import { requireOptionalNativeModule } from "expo";

const native = requireOptionalNativeModule<{ isPowerSaveMode?: () => boolean }>("StarScaleAlertSounds");
/** Battery saver on. A build of the app older than this reading says no. */
export const saving = () => { if (process.env.EXPO_PUBLIC_DEMO === "1") return false; try { return native?.isPowerSaveMode?.() === true; } catch { return false; } };
