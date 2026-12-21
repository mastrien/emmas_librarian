import type { QrScannerPort } from './readPairingCode';

/**
 * The scanner of the phone, over Capacitor's ML Kit plugin (loaded when first used, so the browser copy never
 * downloads it). It is only glue: the steps and the messages are in `readPairingCode`, which is tested.
 *
 * @example const text = await readPairingCode(mlkitQrScanner());
 */
export function mlkitQrScanner(): QrScannerPort {
  const plugin = () => import('@capacitor-mlkit/barcode-scanning');
  return {
    requestCameraPermission: async () => {
      const { BarcodeScanner } = await plugin();
      return (await BarcodeScanner.requestPermissions()).camera === 'granted';
    },
    isModuleAvailable: async () => {
      const { BarcodeScanner } = await plugin();
      return (await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable()).available;
    },
    installModule: async () => {
      const { BarcodeScanner, GoogleBarcodeScannerModuleInstallState: State } = await plugin();
      let done: () => void = () => undefined;
      const finished = new Promise<void>((resolve, reject) => {
        done = resolve;
        void BarcodeScanner.addListener('googleBarcodeScannerModuleInstallProgress', ({ state }) => {
          if (state === State.COMPLETED) resolve();
          if (state === State.FAILED || state === State.CANCELED) reject(new Error('the download did not finish'));
        });
      });
      try {
        await BarcodeScanner.installGoogleBarcodeScannerModule();
        await finished;
      } finally {
        done();
        await BarcodeScanner.removeAllListeners();
      }
    },
    scan: async () => {
      const { BarcodeScanner, BarcodeFormat } = await plugin();
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      return barcodes[0]?.rawValue ?? null;
    },
  };
}
