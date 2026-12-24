// Run after `npx cap add android` (the android/ folder is generated and not committed): npm run android:prepare
import fs from 'fs';
import path from 'path';
import { version } from '../../package.json';
import { prepareGradle } from './gradlePatches';
import { prepareManifest } from './manifestPatches';

const APP = path.join(__dirname, '../../android/app');

function patchFile(file: string, patch: (text: string) => string, what: string): void {
  if (!fs.existsSync(file)) {
    throw new Error(`File not found. Offending value: "${file}". Expected shape: run "npx cap add android" first`);
  }
  const before = fs.readFileSync(file, 'utf8');
  const after = patch(before);
  fs.writeFileSync(file, after);
  console.log(`${path.basename(file)} ${before === after ? 'was already prepared' : `prepared: ${what}`}`);
}

patchFile(path.join(APP, 'src/main/AndroidManifest.xml'), prepareManifest, 'cleartext, camera, scanner module');
patchFile(path.join(APP, 'build.gradle'), (gradle) => prepareGradle(gradle, version), `version ${version}`);
