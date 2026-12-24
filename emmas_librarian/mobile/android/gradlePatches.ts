const VERSION_SHAPE = /^(\d+)\.(\d{1,2})\.(\d{1,2})$/;

/**
 * The number Android compares to decide what is an update: it must grow with every published version. Two digits for
 * the minor and two for the patch keep the order of the versions.
 *
 * @example versionCodeOf('1.5.0') // 10500
 * @throws Error for a version that is not major.minor.patch, or whose minor or patch passes 99
 */
export function versionCodeOf(version: string): number {
  const parts = VERSION_SHAPE.exec(version);
  if (!parts) {
    throw new Error(
      `Version without a version code. Offending value: "${version}". Expected shape: "1.5.0", minor and patch up to 99`,
    );
  }
  return Number(parts[1]) * 10000 + Number(parts[2]) * 100 + Number(parts[3]);
}

/** Replaces one setting of the generated build.gradle, and throws when it is not there: a silent miss would ship 1.0. */
function replaceSetting(gradle: string, setting: RegExp, replacement: string): string {
  if (!setting.test(gradle)) {
    throw new Error(
      `Setting not found: ${setting}. Offending value: "${gradle.slice(0, 80)}". Expected shape: the app/build.gradle of "npx cap add android"`,
    );
  }
  return gradle.replace(setting, replacement);
}

/**
 * Gives the generated app/build.gradle the version of package.json. `npx cap add android` always writes version 1.0,
 * code 1, and Android refuses to install a lower code over a higher one. Running it again changes nothing.
 *
 * @example prepareGradle('versionCode 1\nversionName "1.0"', '1.5.0') // 'versionCode 10500\nversionName "1.5.0"'
 */
export function prepareGradle(gradle: string, version: string): string {
  const withCode = replaceSetting(gradle, /versionCode \d+/, `versionCode ${versionCodeOf(version)}`);
  return replaceSetting(withCode, /versionName "[^"]*"/, `versionName "${version}"`);
}
