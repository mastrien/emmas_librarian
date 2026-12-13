import fs from 'fs';
import os from 'os';
import path from 'path';
import type { BrowserWindow, BrowserWindowConstructorOptions } from 'electron';

/** Turns an HTML document into the bytes of a PDF. */
export type PrintPdf = (html: string) => Promise<Buffer>;

/** A window nobody sees, only to print: no scripts, no access to the app. */
export const PRINT_WINDOW: BrowserWindowConstructorOptions = {
  show: false,
  webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false },
};

export type PrintWindow = Pick<BrowserWindow, 'loadFile' | 'destroy'> & {
  webContents: Pick<BrowserWindow['webContents'], 'printToPDF'>;
};

/**
 * Prints through a hidden window. The page goes through a temporary file, because a data URL is cut off for a long
 * diary; both the file and the window are gone when it returns, whatever happens.
 *
 * @example const print = printHtmlWith(() => new BrowserWindow(PRINT_WINDOW)); await print('<h1>Diário</h1>');
 */
export function printHtmlWith(openWindow: () => PrintWindow): PrintPdf {
  return async (html) => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'emma-pdf-'));
    const window = openWindow();
    try {
      const page = path.join(folder, 'page.html');
      fs.writeFileSync(page, html, 'utf8');
      await window.loadFile(page);
      return await window.webContents.printToPDF({
        pageSize: 'A4',
        printBackground: true,
        margins: { top: 0.8, bottom: 0.8, left: 0.8, right: 0.8 },
      });
    } finally {
      window.destroy();
      fs.rmSync(folder, { recursive: true, force: true });
    }
  };
}
