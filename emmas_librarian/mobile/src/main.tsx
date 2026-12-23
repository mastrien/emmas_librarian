import '@fontsource-variable/lexend';
import '@fontsource-variable/source-serif-4';
import '@fontsource-variable/jetbrains-mono';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installAndroidBack } from './androidBack';
import { browserLocalEnvironment } from './local/browserWorkspace';
import { LookProvider } from './look/LookContext';
import { StorageDraftStore, DraftStoreProvider } from './session/DraftStore';
import { loadLook } from './theme';
import { mlkitQrScanner } from './sync/mlkitQrScanner';
import { readPairingCode } from './sync/readPairingCode';
import './tokens.css';
import './styles.css';

const isNativeApp = (): boolean =>
  Boolean((window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

/** Reads the pairing QR code with the camera (Android app only; the plugin is loaded when first used). */
const scanPairingCode = (): Promise<string> => readPairingCode(mlkitQrScanner());

/** Capacitor ends the activity on every back press unless the app answers it (see androidBack.ts). */
if (isNativeApp()) {
  import('@capacitor/app').then(({ App: AndroidApp }) => installAndroidBack(AndroidApp, window.history));
}

const environment = browserLocalEnvironment({
  indexedDB: window.indexedDB,
  crypto: window.crypto,
  fetch: (...args) => fetch(...args),
  userAgent: navigator.userAgent,
  newUuid: () => window.crypto.randomUUID(),
  scan: isNativeApp() ? scanPairingCode : undefined,
});

const look = loadLook(window.localStorage, window.matchMedia('(prefers-color-scheme: dark)').matches);

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LookProvider initial={look} storage={window.localStorage} root={document.documentElement}>
      <DraftStoreProvider store={new StorageDraftStore(window.localStorage)}>
        <App environment={environment} />
      </DraftStoreProvider>
    </LookProvider>
  </React.StrictMode>,
);
