/**
 * What reading the pairing QR code needs from the phone. A named port, so the steps (and what is said when one
 * fails) are tested without a camera, Google Play services or Android; `mlkitQrScanner.ts` is the real one.
 */
export interface QrScannerPort {
  /** Asks for the camera; true when it may be used. */
  requestCameraPermission(): Promise<boolean>;
  /** Whether Google's scanner module is on the phone (it is a separate download, and needs Play services). */
  isModuleAvailable(): Promise<boolean>;
  /** Downloads the scanner module; resolves when it is ready, rejects when the download failed or was cancelled. */
  installModule(): Promise<void>;
  /** Opens the camera until a QR code is read; the text of the first one, or null when none was read. */
  scan(): Promise<string | null>;
}

/** What the person is told to do whenever the camera cannot be used: the same code can be pasted instead (issue #216). */
const PASTE_INSTEAD = 'Cole o código de pareamento do computador no campo abaixo.';

/** How long the module download may take before the person is sent to the paste field (a slow first use). */
export const MODULE_INSTALL_TIMEOUT_MS = 120_000;

const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error));

async function prepareModule(scanner: QrScannerPort, waitMs: number): Promise<void> {
  if (await scanner.isModuleAvailable()) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooSlow = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`the download took more than ${waitMs / 1000} s`)), waitMs);
  });
  try {
    await Promise.race([scanner.installModule(), tooSlow]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reads the pairing QR code with the camera, step by step: permission, the scanner module (downloaded on a phone
 * that lacks it), then the camera. Every failure ends with the instruction to paste the code instead, so the
 * person is never left with a button that does nothing (issue #216). The text of the QR code is returned as is.
 *
 * @example const text = await readPairingCode(mlkitQrScanner()); // then workspace.pair(text)
 */
export async function readPairingCode(
  scanner: QrScannerPort,
  waitMs: number = MODULE_INSTALL_TIMEOUT_MS,
): Promise<string> {
  if (!(await scanner.requestCameraPermission())) {
    throw new Error(`O app não tem permissão para usar a câmera. ${PASTE_INSTEAD}`);
  }
  try {
    await prepareModule(scanner, waitMs);
  } catch (error) {
    throw new Error(
      `Não consegui preparar o leitor de QR code (ele precisa do Google Play services e de internet na primeira vez: ${reason(error)}). ${PASTE_INSTEAD}`,
    );
  }
  let text: string | null;
  try {
    text = await scanner.scan();
  } catch (error) {
    throw new Error(`A leitura do QR code não funcionou (${reason(error)}). ${PASTE_INSTEAD}`);
  }
  if (!text) throw new Error(`Nenhum QR code foi lido. Aponte a câmera para o código do computador e tente de novo.`);
  return text;
}
