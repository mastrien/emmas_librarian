import fs from 'fs';
import path from 'path';

// What `npx cap add android` brings with Capacitor's own logo. Left in place, a phone would pick the smaller template
// icon of its own density over ours, which exists as a vector (Android 8 on) and in one size for older versions.
const TEMPLATE_ART = /^(ic_launcher(_round|_foreground|_background)?|splash)\.(png|xml)$/;
const ART_FOLDER = /^(drawable|mipmap)/;

function removeTemplateArt(resDir: string): void {
  for (const folder of fs.readdirSync(resDir).filter((name) => ART_FOLDER.test(name))) {
    const inFolder = path.join(resDir, folder);
    for (const file of fs.readdirSync(inFolder).filter((name) => TEMPLATE_ART.test(name))) {
      fs.rmSync(path.join(inFolder, file));
    }
  }
}

/**
 * Replaces the icon and the opening screen of the generated project with the app's own resources.
 *
 * @example installLauncherArt('android/app/src/main/res', 'mobile/android/res')
 */
export function installLauncherArt(resDir: string, ownRes: string): void {
  removeTemplateArt(resDir);
  fs.cpSync(ownRes, resDir, { recursive: true });
}

const TEMPLATE_SPLASH = '<item name="android:background">@drawable/splash</item>';
const OWN_SPLASH = `<item name="windowSplashScreenBackground">@color/ic_launcher_background</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/emma_logo</item>`;

/**
 * Makes the opening screen the logo on the icon's background, in place of the template's full-screen picture.
 *
 * @example prepareStyles('<item name="android:background">@drawable/splash</item>')
 *   // '<item name="windowSplashScreenBackground">...<item name="windowSplashScreenAnimatedIcon">...'
 * @throws Error when the styles.xml has neither the template's picture nor ours
 */
export function prepareStyles(styles: string): string {
  if (styles.includes('windowSplashScreenAnimatedIcon')) return styles;
  if (!styles.includes(TEMPLATE_SPLASH)) {
    throw new Error(
      `Opening screen not found. Offending value: "${styles.slice(0, 80)}". Expected shape: a styles.xml with ${TEMPLATE_SPLASH}`,
    );
  }
  return styles.replace(TEMPLATE_SPLASH, OWN_SPLASH);
}
