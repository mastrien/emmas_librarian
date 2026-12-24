import { describe, it, expect } from 'vitest';
import { prepareGradle, versionCodeOf } from '../gradlePatches';

const GENERATED = 'defaultConfig {\n    versionCode 1\n    versionName "1.0"\n    minSdkVersion 24\n}';

describe('versionCodeOf', () => {
  it('grows with the version, also when the minor or the patch gets a second digit', () => {
    const inOrder = ['1.5.0', '1.5.9', '1.5.10', '1.6.0', '1.10.0', '1.99.99', '2.0.0'].map(versionCodeOf);

    expect(inOrder).toEqual([10500, 10509, 10510, 10600, 11000, 19999, 20000]);
  });

  it.each(['1.5', '1.5.0-beta.1', '1.100.0', '1.5.100', 'v1.5.0', ''])('refuses "%s" and names it', (version) => {
    expect(() => versionCodeOf(version)).toThrow(`Offending value: "${version}"`);
  });
});

describe('prepareGradle', () => {
  it('writes the version of the app and leaves the other settings alone', () => {
    expect(prepareGradle(GENERATED, '1.5.0')).toBe(
      'defaultConfig {\n    versionCode 10500\n    versionName "1.5.0"\n    minSdkVersion 24\n}',
    );
  });

  it('changes nothing the second time, and follows a new version', () => {
    const once = prepareGradle(GENERATED, '1.5.0');

    expect(prepareGradle(once, '1.5.0')).toBe(once);
    expect(prepareGradle(once, '1.6.0')).toContain('versionCode 10600\n    versionName "1.6.0"');
  });

  it.each(['versionCode 1', 'versionName "1.0"'])('fails when the generated file has only %s', (setting) => {
    expect(() => prepareGradle(setting, '1.5.0')).toThrow('Setting not found');
  });
});
