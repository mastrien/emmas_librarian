const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { launchApp, getFirstWindow, createProject, dismissChangelog } = require('./helpers');

const editor = (window) => window.locator('[contenteditable="true"]').first();

async function openTodayPage(window) {
  await window.getByTestId('tab-diary').click();
  // Board 155: "+" beside "Páginas" opens (or creates) today's page.
  await window.getByRole('button', { name: 'Página de hoje', exact: true }).click();
  await expect(editor(window)).toBeVisible({ timeout: 10000 });
}

/** Replaces the whole page content, typing like a user (the editor is Lexical/contentEditable). */
async function writePage(window, text) {
  await editor(window).click();
  await window.keyboard.press('Control+A');
  await window.keyboard.type(text);
}

// The diary saves by itself 2s after the last keystroke (no save button since the redesign).
async function saveNow(window) {
  await expect(window.locator('.diary-save--done')).toContainText('Salvo às', { timeout: 10000 });
  await expect(window.getByText('Não salvo')).toBeHidden();
}

async function withProject(run) {
  const electronApp = await launchApp();
  const window = await getFirstWindow(electronApp);
  try {
    await createProject(window, 'Diário ' + Date.now());
    await run(window);
  } finally {
    await electronApp.close();
  }
}

test.describe('Project diary', () => {
  test('opening a page written outside the editor does not rewrite it', async () => {
    await withProject(async (window) => {
      // Arca 424: the editor turned the bare address into a link and saved it without a keystroke.
      const text = 'Ver https://doi.org/10.1002/qj.3803 depois.';
      const projectId = Number(window.url().match(/projects\/(\d+)/)[1]);
      const call = (...args) => window.evaluate((a) => window.electronAPI.invoke(...a), args);
      await call('diary:save', projectId, '2026-01-04', text, null);
      await window.getByTestId('tab-diary').click();
      await window.locator('.diary-page', { hasText: '04/01' }).click();
      await expect(editor(window)).toContainText('depois.');
      // Longer than the autosave delay.
      await window.waitForTimeout(3500);

      const [entry] = await call('diary:getAll', projectId);
      expect(entry.content).toBe(text);
    });
  });

  test("autosaves today's page and shows it again after reloading the app", async () => {
    await withProject(async (window) => {
      await openTodayPage(window);
      await writePage(window, 'Primeira leitura do artigo de teste.');

      await expect(window.getByText('Não salvo')).toBeVisible();
      // Autosave fires 2s after the last keystroke.
      await expect(window.getByText('Não salvo')).toBeHidden({ timeout: 10000 });

      await window.reload();
      await dismissChangelog(window);
      await window.getByTestId('tab-diary').click();
      await window
        .getByRole('navigation', { name: 'Páginas do diário' })
        .getByRole('button', { name: /^Hoje/ })
        .click();
      await expect(editor(window)).toContainText('Primeira leitura do artigo de teste.');
    });
  });

  test('restores a previous version from the history', async () => {
    await withProject(async (window) => {
      await openTodayPage(window);
      await writePage(window, 'Versão um do diário.');
      await saveNow(window);
      await writePage(window, 'Versão dois do diário.');
      await saveNow(window);

      await window.getByTitle('Histórico de Versões').click();
      const dialog = window.getByRole('dialog', { name: 'Histórico de Versões' });
      await expect(dialog).toBeVisible();
      // Board 180: the newest earlier version is chosen, and the diff against the current text is marked.
      await expect(dialog.locator('.diary-history__text del')).toHaveText('um');
      await expect(dialog.locator('.diary-history__text ins')).toHaveText('dois');
      await dialog.getByRole('button', { name: 'Restaurar esta versão' }).click();

      await expect(editor(window)).toContainText('Versão um do diário.');
      await expect(editor(window)).not.toContainText('Versão dois do diário.');
    });
  });

  test('deletes a page after confirmation', async () => {
    await withProject(async (window) => {
      await openTodayPage(window);
      await writePage(window, 'Página que será excluída.');
      await saveNow(window);

      await window.getByTitle('Excluir página').click();
      await expect(window.getByText('Excluir página?')).toBeVisible();
      await window.getByRole('button', { name: 'Excluir', exact: true }).click();

      await expect(window.getByText('Nenhuma página ainda.')).toBeVisible();
      await expect(editor(window)).toBeHidden();
    });
  });

  // Smoke test of the page that overwrote another. The local IPC answers too fast to reproduce the race here, so what
  // proves it is DiarySection.test ("never mixes the text of two pages"), where one page answers late.
  test('opening pages in quick succession never moves text from one page to another', async () => {
    await withProject(async (window) => {
      const projectId = Number((await window.evaluate(() => location.hash)).match(/projects\/(\d+)/)[1]);
      const call = (channel, ...args) =>
        window.evaluate(([c, a]) => window.electronAPI.invoke(c, ...a), [channel, args]);
      await call('diary:save', projectId, '2026-03-04', 'Página A original');
      await call('diary:save', projectId, '2026-03-05', 'Página B original');
      await window.getByTestId('tab-diary').click();
      const pages = window.getByRole('navigation', { name: 'Páginas do diário' });
      const pageA = pages.getByRole('button', { name: /^04\/03/ });
      const pageB = pages.getByRole('button', { name: /^05\/03/ });

      for (let i = 0; i < 8; i += 1) {
        await pageA.click();
        await pageB.click();
      }
      await expect(editor(window)).toContainText('Página B original');
      await writePage(window, 'Página B editada');
      await saveNow(window);

      expect((await call('diary:getOne', projectId, '2026-03-04')).content).toBe('Página A original');
      expect((await call('diary:getOne', projectId, '2026-03-05')).content).toContain('Página B editada');
    });
  });

  // Arca 196. Only the app can print: the PDF comes from a hidden window of the main process.
  for (const [format, name, starts] of [
    ['Markdown', 'diario.md', '# Diário de pesquisa'],
    ['PDF', 'diario.pdf', '%PDF-'],
  ]) {
    test(`exports the diary as ${format}, with what was just typed`, async () => {
      const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'playwright-diary-'));
      const target = path.join(folder, name);
      const electronApp = await launchApp({ E2E_MOCK_SAVE_FILE_PATH: target });
      const window = await getFirstWindow(electronApp);
      try {
        await createProject(window, 'Diário ' + Date.now());
        await openTodayPage(window);
        await writePage(window, 'Achado exportado.');

        // Arca 420: the export sits on the title's line.
        const title = await window.getByRole('heading', { name: 'Diário', exact: true }).boundingBox();
        const exportButton = window.getByRole('button', { name: 'Exportar diário', exact: true });
        const button = await exportButton.boundingBox();
        expect(Math.abs(button.y + button.height / 2 - (title.y + title.height / 2))).toBeLessThan(6);
        expect(button.x).toBeGreaterThan(title.x + title.width);
        await exportButton.click();
        const dialog = window.getByRole('dialog', { name: 'Exportar diário' });
        await dialog.getByRole('button', { name: format, exact: true }).click();
        await dialog.getByRole('button', { name: 'Exportar', exact: true }).click();

        await expect(window.getByText('Diário exportado.')).toBeVisible({ timeout: 20000 });
        const file = fs.readFileSync(target);
        expect(file.subarray(0, starts.length * 2).toString('utf8')).toContain(starts);
        if (format === 'Markdown') expect(file.toString('utf8')).toContain('Achado exportado.');
        else expect(file.length).toBeGreaterThan(1000);
      } finally {
        await electronApp.close();
        fs.rmSync(folder, { recursive: true, force: true });
      }
    });
  }
});
