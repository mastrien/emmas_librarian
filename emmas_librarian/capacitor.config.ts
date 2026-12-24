import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The phone app (docs/planos/2026-11-21_mobile_robusto.md): the build of `mobile/` (`dist-mobile/`), run in Android's
 * WebView. Cleartext is allowed because the app talks to the computer's sync port over plain HTTP on the
 * local network; everything of value on it is already sealed by the secure channel (core/sync/crypto).
 *
 * Build and run (needs the Android SDK; the signed APK comes from .github/workflows/android-apk.yml):
 *   npm run build:mobile && npx cap add android && npx cap sync android && npx cap open android
 */
const config: CapacitorConfig = {
  appId: 'app.emmaslibrarian.mobile',
  appName: "Emma's Librarian",
  webDir: 'dist-mobile',
  // The opening screen's color (mobile/android/res), so the wait for the page is not a black screen.
  backgroundColor: '#0F172A',
  server: {
    // Served from https://localhost inside the WebView; the sync calls go out to http://<computer>:<port>.
    androidScheme: 'https',
    // Lets the native HTTP client reach http://<computer>:<port> (Android blocks cleartext by default).
    cleartext: true,
  },
  plugins: {
    // fetch() leaves the WebView and goes through the native HTTP client: no CORS preflight and no mixed-content block
    // for the https://localhost page calling http://<computer> (#208). Without it the WebView would refuse the call.
    CapacitorHttp: { enabled: true },
  },
};

export default config;
