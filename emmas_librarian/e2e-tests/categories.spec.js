const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { launchApp, getFirstWindow, createProject, dismissChangelog } = require('./helpers');
const { IMPORTED_TITLE, copyFixturePdf, importFixturePdf, openReader } = require('./articleFixture');

/** Creates a category in the "Categorias do Projeto" modal. `options` only for list types. */
async function addCategory(window, name, typeLabel, options) {
  // "Nova categoria" opens its form below the list (board 178); once open, the button stays open for the next one.
  if (!(await window.getByPlaceholder('Nome (ex: Metodologia)').isVisible())) {
    await window.getByRole('button', { name: 'Nova categoria' }).click();
  }
  await window.getByPlaceholder('Nome (ex: Metodologia)').fill(name);
  await window
    .locator('select', { has: window.locator('option', { hasText: 'Múltipla escolha' }) })
    .first()
    .selectOption({ label: typeLabel });
  if (options) await window.getByPlaceholder(/Opções separadas por vírgula/).fill(options);
  await window.getByPlaceholder('Nome (ex: Metodologia)').press('Enter');
  await expect(window.getByText(name, { exact: true }).first()).toBeVisible();
}

// Board 178: a narrow window (470px); on a 1000px window nothing in it runs past its right edge.
async function expectRoomyCategoriesModal(electronApp, window) {
  await electronApp.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1000, 850));
  const dialog = window.getByRole('dialog', { name: 'Categorias do Projeto' });
  await expect.poll(async () => Math.round((await dialog.boundingBox()).width)).toBe(470);
  const spill = await dialog.evaluate((node) => {
    const right = node.getBoundingClientRect().right;
    return Math.max(
      ...[...node.querySelectorAll('button, input, select')].map((el) => el.getBoundingClientRect().right - right),
    );
  });
  expect(spill).toBeLessThanOrEqual(0);
}

/** In the reader's categories panel (opened by "Categorias" on the bar, board 169): the editor for one category, found by its label. */
const categoryEditor = (window, category) => window.locator('label', { hasText: category }).locator('..');

/** The cell of `articleTitle` under the column `category` in the project's categories matrix (board 156). */
async function categoryCell(window, articleTitle, category) {
  // A header reads its kind and fill count on one line ("TEXTO · 1/1"), then the category name.
  const headers = await window.locator('table thead th').allInnerTexts();
  const column = headers.findIndex((h) => h.trim().split('\n').pop().trim() === category);
  expect(column, `column "${category}" in ${JSON.stringify(headers)}`).toBeGreaterThan(-1);
  return window.locator('table tbody tr', { hasText: articleTitle }).locator('td').nth(column);
}

// Arca 202. Real drag and drop: jsdom has no layout, so only the app can tell which gap a line is dropped in.
test('dragging a category changes the order of the columns, and it is still there after a reload', async () => {
  const electronApp = await launchApp();
  const window = await getFirstWindow(electronApp);

  try {
    await createProject(window, 'Ordem ' + Date.now());
    await window.getByTestId('tab-categories').click();
    await window.getByRole('button', { name: 'Gerenciar categorias' }).click();
    await addCategory(window, 'Primeira', 'Texto');
    await addCategory(window, 'Segunda', 'Texto');

    const dialog = window.getByRole('dialog', { name: 'Categorias do Projeto' });
    const lines = dialog.locator('[draggable="true"] .categories-row-name');
    await dialog
      .locator('[draggable="true"]', { hasText: 'Segunda' })
      .dragTo(dialog.locator('[draggable="true"]', { hasText: 'Primeira' }), { targetPosition: { x: 40, y: 4 } });
    await expect(lines).toHaveText(['Segunda', 'Primeira']);

    await window.reload();
    await window.getByRole('button', { name: 'Gerenciar categorias' }).click();
    await expect(lines).toHaveText(['Segunda', 'Primeira']);
  } finally {
    await electronApp.close();
  }
});

test('F-11 Create categories, classify an article in the reader and export the values', async () => {
  const fixture = copyFixturePdf();
  const csvDir = fs.mkdtempSync(path.join(os.tmpdir(), 'playwright-categories-'));
  const csvPath = path.join(csvDir, 'export.csv');
  const electronApp = await launchApp({
    E2E_MOCK_OPEN_MULTIPLE_FILES: fixture.pdfPath,
    E2E_MOCK_SAVE_FILE_PATH: csvPath,
  });
  const window = await getFirstWindow(electronApp);

  try {
    await createProject(window, 'Categorias ' + Date.now());
    await importFixturePdf(window);

    // "Gerenciar categorias" is the primary action of the Categorias section since the redesign (board 156).
    await window.getByTestId('tab-categories').click();
    await window.getByRole('button', { name: 'Gerenciar categorias' }).click();
    await addCategory(window, 'Metodologia', 'Texto');
    await addCategory(window, 'Tipo de estudo', 'Lista', 'Qualitativa, Quantitativa');
    await addCategory(window, 'Revisado', 'Sim ou não');
    // The line of a category says its type (board 178); the options are seen when it is edited.
    await expect(window.locator('.categories-type-chip', { hasText: 'Lista' })).toBeVisible();
    await expectRoomyCategoriesModal(electronApp, window);
    await window.getByRole('button', { name: 'Fechar', exact: true }).click();

    // Classify the article where users do it: the reader's categories panel.
    await window.getByTestId('tab-articles').click();
    // The categories section has a table too: wait for the articles one before clicking a title in it.
    await window.waitForURL(/\/articles$/);
    await expect(window.getByTestId('main-articles-table')).toBeVisible();
    await openReader(window);
    await window.getByRole('button', { name: 'Categorias', exact: true }).click();
    await categoryEditor(window, 'Metodologia').getByText('Adicionar').click();
    await window.keyboard.type('Survey online');
    await window.keyboard.press('Enter');
    await categoryEditor(window, 'Tipo de estudo').locator('select').selectOption('Quantitativa');
    await categoryEditor(window, 'Revisado').locator('select').selectOption('true');
    await expect(categoryEditor(window, 'Metodologia')).toContainText('Survey online');
    // The panel is the app window now (it was a floating card): close it with its X before leaving the reader.
    await window.getByRole('dialog', { name: 'Categorias' }).getByRole('button', { name: 'Fechar' }).click();

    // The project's Categories tab lists the saved values, also after reloading the app.
    await window.goBack();
    await window.waitForURL(/\/projects\/\d+/);
    for (const reload of [false, true]) {
      if (reload) {
        await window.reload();
        await dismissChangelog(window);
      }
      await window.getByTestId('tab-categories').click();
      // The section is a navigation now; categoryCell reads the headers once, so wait for the new table.
      await window.waitForURL(/\/categories$/);
      await expect(window.locator('table thead th', { hasText: 'Metodologia' })).toBeVisible();
      await expect(await categoryCell(window, IMPORTED_TITLE, 'Metodologia')).toHaveText('Survey online');
      await expect(await categoryCell(window, IMPORTED_TITLE, 'Tipo de estudo')).toHaveText('Quantitativa');
      await expect(await categoryCell(window, IMPORTED_TITLE, 'Revisado')).toHaveText('Sim');
    }

    // A click on a cell edits it in place; the new value is saved.
    await (await categoryCell(window, IMPORTED_TITLE, 'Metodologia')).getByRole('button').click();
    const editor = window.locator('.matrix-cell--editing input');
    await editor.fill('Survey presencial');
    await editor.press('Tab');
    await expect(await categoryCell(window, IMPORTED_TITLE, 'Metodologia')).toHaveText('Survey presencial');

    // The CSV export carries one column per category.
    await window.getByRole('button', { name: 'Exportar', exact: true }).hover();
    await window.getByRole('button', { name: 'Exportar CSV' }).click();
    await expect
      .poll(() => (fs.existsSync(csvPath) ? fs.readFileSync(csvPath, 'utf8') : ''), { timeout: 10000 })
      .toContain('Survey presencial');
    const [header, row] = fs.readFileSync(csvPath, 'utf8').trim().split('\n');
    expect(header).toBe('id,doi,title,authors,year,source,status,archive_note,Metodologia,Tipo de estudo,Revisado');
    expect(row).toContain('"Survey presencial","Quantitativa","true"');
  } finally {
    await electronApp.close();
    fixture.cleanup();
    fs.rmSync(csvDir, { recursive: true, force: true });
  }
});
