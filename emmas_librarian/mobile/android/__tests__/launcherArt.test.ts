import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installLauncherArt, prepareStyles } from '../launcherArt';

const OWN_RES = path.join(__dirname, '../res');
let resDir: string;

function write(file: string, text: string): void {
  fs.mkdirSync(path.dirname(path.join(resDir, file)), { recursive: true });
  fs.writeFileSync(path.join(resDir, file), text);
}

function filesOf(dir: string): string[] {
  const all = fs.readdirSync(dir, { recursive: true, withFileTypes: true });
  return all.filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));
}

beforeEach(() => {
  resDir = fs.mkdtempSync(path.join(os.tmpdir(), 'emma-res-'));
});

afterEach(() => {
  fs.rmSync(resDir, { recursive: true, force: true });
});

describe('installLauncherArt', () => {
  it('leaves no file of the template icon or opening screen, in any density', () => {
    const template = [
      'mipmap-hdpi/ic_launcher.png',
      'mipmap-xxxhdpi/ic_launcher.png',
      'mipmap-xxxhdpi/ic_launcher_round.png',
      'mipmap-mdpi/ic_launcher_foreground.png',
      'mipmap-anydpi-v26/ic_launcher.xml',
      'drawable/splash.png',
      'drawable-land-xhdpi/splash.png',
      'drawable-v24/ic_launcher_foreground.xml',
      'values/ic_launcher_background.xml',
    ];
    template.forEach((file) => write(file, 'capacitor'));

    installLauncherArt(resDir, OWN_RES);

    const leftovers = filesOf(resDir).filter((file) => fs.readFileSync(file, 'utf8') === 'capacitor');
    expect(leftovers).toEqual([]);
    expect(fs.readFileSync(path.join(resDir, 'mipmap-anydpi-v26/ic_launcher.xml'), 'utf8')).toContain('emma_logo');
  });

  it('keeps the resources that are not art, and changes nothing the second time', () => {
    write('values/strings.xml', 'names');
    write('drawable/other.png', 'other');

    installLauncherArt(resDir, OWN_RES);
    const once = filesOf(resDir);
    installLauncherArt(resDir, OWN_RES);

    expect(filesOf(resDir)).toEqual(once);
    expect(fs.readFileSync(path.join(resDir, 'values/strings.xml'), 'utf8')).toBe('names');
    expect(fs.existsSync(path.join(resDir, 'drawable/other.png'))).toBe(true);
  });

  it('draws the same logo as the app', () => {
    const pathOf = (file: string, attribute: string) =>
      new RegExp(`${attribute}="([^"]+)"`).exec(fs.readFileSync(file, 'utf8'))?.[1].replace(/\s+/g, ' ').trim();

    const icon = pathOf(path.join(OWN_RES, 'drawable/emma_logo.xml'), 'android:pathData');

    expect(icon).toMatch(/^M\d+/);
    expect(icon).toBe(pathOf(path.join(__dirname, '../../public/logo.svg'), '<path d'));
  });
});

describe('prepareStyles', () => {
  const GENERATED =
    '<style name="AppTheme.NoActionBarLaunch"><item name="android:background">@drawable/splash</item></style>';

  it('opens with the logo instead of the template picture, once', () => {
    const once = prepareStyles(GENERATED);

    expect(once).toContain('<item name="windowSplashScreenAnimatedIcon">@drawable/emma_logo</item>');
    expect(once).not.toContain('@drawable/splash');
    expect(prepareStyles(once)).toBe(once);
  });

  it('names the offending text when the opening screen is not there', () => {
    expect(() => prepareStyles('<resources/>')).toThrow('Offending value: "<resources/>"');
  });
});
