// @vitest-environment node
import fs from 'fs';
import { describe, expect, it } from 'vitest';
import { printHtmlWith, type PrintWindow } from '../htmlPdf';

/** Records the page it was given and whether it was closed; `printToPDF` can be made to fail. */
class FakePrintWindow {
  loaded = '';
  page = '';
  destroyed = false;
  constructor(private readonly failure?: Error) {}

  readonly window = {
    loadFile: async (file: string) => {
      this.loaded = file;
      this.page = fs.readFileSync(file, 'utf8');
    },
    destroy: () => {
      this.destroyed = true;
    },
    webContents: {
      printToPDF: async () => {
        if (this.failure) throw this.failure;
        return Buffer.from('%PDF-1.7');
      },
    },
  } as unknown as PrintWindow;
}

describe('printHtmlWith', () => {
  it('prints the page it is given and leaves no window or file behind', async () => {
    const fake = new FakePrintWindow();

    const pdf = await printHtmlWith(() => fake.window)('<h1>Diário</h1>');

    expect(pdf.toString()).toBe('%PDF-1.7');
    expect(fake.page).toBe('<h1>Diário</h1>');
    expect([fake.destroyed, fs.existsSync(fake.loaded)]).toEqual([true, false]);
  });

  it('cleans up when printing fails', async () => {
    const fake = new FakePrintWindow(new Error('sem memória'));

    await expect(printHtmlWith(() => fake.window)('<p>x</p>')).rejects.toThrow('sem memória');

    expect([fake.destroyed, fs.existsSync(fake.loaded)]).toEqual([true, false]);
  });
});
