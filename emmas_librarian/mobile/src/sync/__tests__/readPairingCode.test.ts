import { describe, it, expect, afterEach, vi } from 'vitest';
import { MODULE_INSTALL_TIMEOUT_MS, readPairingCode, type QrScannerPort } from '../readPairingCode';

class FakeScanner implements QrScannerPort {
  calls: string[] = [];
  permission = true;
  moduleReady = true;
  install: () => Promise<void> = async () => undefined;
  scanned: () => Promise<string | null> = async () => 'https://192.168.0.10:47810/#sync=abc';

  async requestCameraPermission(): Promise<boolean> {
    this.calls.push('permission');
    return this.permission;
  }
  async isModuleAvailable(): Promise<boolean> {
    this.calls.push('available?');
    return this.moduleReady;
  }
  async installModule(): Promise<void> {
    this.calls.push('install');
    return this.install();
  }
  async scan(): Promise<string | null> {
    this.calls.push('scan');
    return this.scanned();
  }
}

afterEach(() => vi.useRealTimers());

describe('readPairingCode (issue #216)', () => {
  it('asks for the camera, checks the module and reads the code, in that order', async () => {
    const scanner = new FakeScanner();

    await expect(readPairingCode(scanner)).resolves.toBe('https://192.168.0.10:47810/#sync=abc');

    expect(scanner.calls).toEqual(['permission', 'available?', 'scan']);
  });

  it('installs the module first on a phone that lacks it, then reads', async () => {
    const scanner = new FakeScanner();
    scanner.moduleReady = false;

    await readPairingCode(scanner);

    expect(scanner.calls).toEqual(['permission', 'available?', 'install', 'scan']);
  });

  it('sends the person to the paste field when the camera is refused, without opening the scanner', async () => {
    const scanner = new FakeScanner();
    scanner.permission = false;

    await expect(readPairingCode(scanner)).rejects.toThrow(/permissão para usar a câmera.*Cole o código/);
    expect(scanner.calls).toEqual(['permission']);
  });

  it('says why and sends to the paste field when the module cannot be installed (no Play services, no network)', async () => {
    const scanner = new FakeScanner();
    scanner.moduleReady = false;
    scanner.install = async () => {
      throw new Error('Google Play services is not available');
    };

    const failure = readPairingCode(scanner);

    await expect(failure).rejects.toThrow(
      /Google Play services e de internet.*Google Play services is not available.*Cole o código/,
    );
    expect(scanner.calls).not.toContain('scan');
  });

  it('gives up on a download that never ends instead of leaving the button spinning', async () => {
    vi.useFakeTimers();
    const scanner = new FakeScanner();
    scanner.moduleReady = false;
    scanner.install = () => new Promise<void>(() => undefined);

    const failure = expect(readPairingCode(scanner)).rejects.toThrow(/took more than 120 s.*Cole o código/);
    await vi.advanceTimersByTimeAsync(MODULE_INSTALL_TIMEOUT_MS);

    await failure;
  });

  it('says the reading did not work, and to paste, when the scanner itself fails', async () => {
    const scanner = new FakeScanner();
    scanner.scanned = async () => {
      throw new Error('camera in use');
    };

    await expect(readPairingCode(scanner)).rejects.toThrow(
      /leitura do QR code não funcionou \(camera in use\).*Cole o código/,
    );
  });

  it('asks to try again when no code was read', async () => {
    const scanner = new FakeScanner();
    scanner.scanned = async () => null;

    await expect(readPairingCode(scanner)).rejects.toThrow('Nenhum QR code foi lido');
  });
});
