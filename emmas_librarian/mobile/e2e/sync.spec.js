// The phone client in a real browser against a real desktop sync stack: pair with the code, copy the library, write
// offline, and let the computer decide (dry run). See mobile/e2e/syncServer.ts and docs/sincronizacao-celular.md.
const { test, expect } = require('@playwright/test');
const { METADATA } = require('../../e2e-tests/fixtures/articleContent.cjs');

test.beforeEach(({ request }) => control(request, 'POST', 'reset'));

const control = (request, method, route, data) =>
  request.fetch(`/__test/${route}`, { method, data }).then((response) => response.json());

/** Opens the app and goes to Sincronização. */
async function openSync(page) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Sincronização' }).click();
  await expect(page.getByRole('heading', { name: 'Sincronização' })).toBeVisible();
}

/** Opens the app and goes to Ajustes. */
async function openAjustes(page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Projetos' })).toBeVisible({ timeout: 15000 });
  await page.getByRole('link', { name: 'Ajustes' }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
}

/** Makes the computer unreachable (the phone out of the Wi-Fi) without breaking the app's own files. */
const unreachable = (page) => page.route('**/api/sync/**', (route) => route.abort());
const reachable = (page) => page.unroute('**/api/sync/**');

/** Taps "Sincronizar agora" and waits until the round trip is over (the button is back). */
async function syncNow(page) {
  await page.getByRole('button', { name: 'Sincronizar agora' }).click();
  await expect(page.getByRole('button', { name: 'Sincronizando…' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sincronizar agora' })).toBeEnabled();
}

async function pairAndSync(page, request) {
  await control(request, 'POST', 'seed');
  await openSync(page);
  await page.getByLabel('Código de pareamento').fill(await control(request, 'GET', 'offer'));
  await page.getByRole('button', { name: 'Parear' }).click();
  await expect(page.getByRole('button', { name: 'Sincronizar agora' })).toBeVisible();
  await syncNow(page);
  await expect(page.getByText(/Última troca (?!nunca)/)).toBeVisible();
  await page.getByRole('link', { name: 'Voltar' }).click();
}

test('the opening screen shows the name and logo, then the projects', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: "Emma's Librarian" })).toBeVisible();
  await expect(page.getByAltText("Logo do Emma's Librarian")).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Projetos' })).toBeVisible({ timeout: 15000 });
});

test('the page keeps the color of the opening screen until the look is on it', async ({ page }) => {
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('/');

  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(15, 23, 42)');

  await page.unroute('**/*.js');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme');
  await expect(page.locator('body')).not.toHaveCSS('background-color', 'rgb(15, 23, 42)');
});

test('uses the desktop’s fonts and tokens, and its appearance choices', async ({ page }) => {
  await openAjustes(page);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Lexend');
  await page.getByRole('button', { name: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Rosa' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'pink');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'pink');
});

test('pairs, copies the computer’s library, and keeps it after a reload', async ({ page, request }) => {
  await pairAndSync(page, request);
  await page.getByRole('link', { name: 'Projetos' }).click();
  await expect(page.getByRole('link', { name: /Revisão sistemática/ })).toContainText('Sincronizado');

  await page.reload();
  await expect(page.getByRole('link', { name: /Revisão sistemática/ })).toBeVisible({ timeout: 15000 });
});

test('shows the categories of an article, and answers them once the computer accepts', async ({ page, request }) => {
  await pairAndSync(page, request);
  await page.getByRole('link', { name: 'Projetos' }).click();
  await page.getByRole('link', { name: /Revisão sistemática/ }).click();
  await page.getByRole('link', { name: /Revisões sistemáticas assistidas/ }).click();

  const field = (name) => page.locator('.m-field').filter({ hasText: name });
  await expect(page.getByRole('heading', { name: 'Categorias' })).toBeVisible();
  await expect(field('Método').getByLabel('Estudo de caso')).toBeChecked();
  await expect(field('Método').getByLabel('Survey')).not.toBeChecked();
  await expect(page.getByLabel('Nota')).toHaveValue('');

  // Answered here: two taps and a text are two things to confirm, and the computer names them.
  await field('Método').getByText('Survey').click();
  await field('Método').getByText('Estudo de caso').click();
  await expect(field('Método').getByLabel('Estudo de caso')).not.toBeChecked();
  await page.getByLabel('Nota').fill('citar na introdução');
  await page.getByRole('link', { name: 'Voltar' }).click();
  await page.goto('/#/sync');
  await syncNow(page);
  await expect(page.getByText(/Aguardando confirmação no computador \(2\)/)).toBeVisible();
  const pending = await control(request, 'GET', 'pending');
  expect(pending.map(({ answer }) => [answer.category, answer.now, answer.sent])).toEqual([
    ['Método', 'Estudo de caso', 'Survey'],
    ['Nota', null, 'citar na introdução'],
  ]);

  await control(request, 'POST', 'apply');
  await syncNow(page);
  await expect(page.getByText('Nada aguardando o computador.')).toBeVisible();
});

test('a diary page written offline reaches the computer only after the person applies it', async ({
  page,
  request,
}) => {
  await pairAndSync(page, request);
  await page.getByRole('link', { name: 'Projetos' }).click();
  await page.getByRole('link', { name: /Revisão sistemática/ }).click();
  await page.getByRole('link', { name: 'Diário' }).click();

  await unreachable(page);
  await page.getByLabel('Página de hoje').fill('Escrito no ônibus, sem rede.');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Salvo no celular.')).toBeVisible();
  // Closing and reopening the app: the page is on the phone, still waiting for the computer.
  await page.goto('/#/sync');
  await syncNow(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText(/Aguardando confirmação no computador \(1\)/)).toBeVisible();

  await page.getByRole('link', { name: 'Voltar' }).click();
  await expect(page.getByText(/1 alteração aguardando confirmação no computador/)).toBeVisible();
  await page.getByRole('link', { name: 'Sincronização' }).click();
  await reachable(page);
  await syncNow(page);
  await expect(page.getByText(/Aguardando confirmação no computador \(1\)/)).toBeVisible();

  let state = await control(request, 'GET', 'state');
  expect(state.diary.map((entry) => entry.content)).toEqual(['Escrito no computador.']);
  expect(await control(request, 'GET', 'pending')).toHaveLength(1);

  await control(request, 'POST', 'apply');
  await syncNow(page);
  await expect(page.getByText('Nada aguardando o computador.')).toBeVisible();
  state = await control(request, 'GET', 'state');
  expect(state.diary.map((entry) => entry.content).sort()).toEqual([
    'Escrito no computador.',
    'Escrito no ônibus, sem rede.',
  ]);
});

/** How many undone changes the phone has written to its storage: a reload right after a tap can beat the write. */
const storedUndone = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open('emma-mobile');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const reading = opening.result.transaction('state').objectStore('state').get('library');
          reading.onerror = () => reject(reading.error);
          reading.onsuccess = () => {
            opening.result.close();
            resolve(reading.result.undone.length);
          };
        };
      }),
  );

test('a change the person rejects is undone on the phone', async ({ page, request }) => {
  await pairAndSync(page, request);
  await page.getByRole('link', { name: 'Projetos' }).click();
  await page.getByRole('link', { name: /Revisão sistemática/ }).click();
  await page.getByRole('link', { name: 'Diário' }).click();
  await page.getByLabel('Página de hoje').fill('Vai ser rejeitado.');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Salvo no celular.')).toBeVisible();
  await page.getByRole('link', { name: 'Projetos' }).click();
  await page.getByRole('link', { name: 'Sincronização' }).click();
  await syncNow(page);
  await expect(page.getByText(/Página do diário ·/)).toBeVisible();

  await control(request, 'POST', 'reject');
  await syncNow(page);
  await expect(page.getByText('Nada aguardando o computador.')).toBeVisible();

  // The text that was undone stays readable, also after the app is closed, until the person clears the list.
  await expect.poll(() => storedUndone(page)).toBe(1);
  await page.reload();
  const undone = page.getByRole('region', { name: 'Desfeitas no celular (1)' });
  await expect(undone).toContainText('Página do diário ·');
  await expect(undone).toContainText('Recusada no computador.');
  await expect(undone.getByText('Vai ser rejeitado.')).toHaveCSS('user-select', 'all');
  await page.getByRole('link', { name: 'Voltar' }).click();
  const note = page.getByRole('link', { name: '1 alteração sua foi desfeita na sincronização. Ver' });
  expect((await note.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await note.click();
  await undone.getByRole('button', { name: 'Limpar a lista' }).click();
  await expect(undone).toBeHidden();
  await expect.poll(() => storedUndone(page)).toBe(0);
  await page.reload();
  await expect(page.getByText('Nada aguardando o computador.')).toBeVisible();
  await expect(undone).toBeHidden();

  await page.getByRole('link', { name: 'Voltar' }).click();
  await expect(page.getByText(/foi desfeita/)).toBeHidden();
  await page.getByRole('link', { name: /Revisão sistemática/ }).click();
  await page.getByRole('link', { name: 'Diário' }).click();
  await expect(page.getByLabel('Página de hoje')).toHaveValue('');
});

test('downloads the PDF, reads it offline, and marks a passage that the computer then receives', async ({
  page,
  request,
}) => {
  await pairAndSync(page, request);
  await page.getByRole('link', { name: 'Projetos' }).click();
  await page.getByRole('link', { name: /Revisão sistemática/ }).click();
  await page.getByRole('link', { name: /Revisões sistemáticas assistidas/ }).click();
  await page.getByRole('button', { name: 'Baixar PDF para ler offline' }).click();
  await expect(page.getByText(/PDF no celular · /)).toBeVisible();

  await unreachable(page);
  await page.getByRole('link', { name: 'Ler PDF' }).click();
  await expect(page.locator('.textLayer').getByText(METADATA.journal).first()).toBeVisible({ timeout: 20000 });
  // A title that does not shrink once widened the whole screen, and the page was drawn for that wrong width.
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - screen.width);
  expect(await overflow()).toBeLessThanOrEqual(0);
  // Zoomed, the page scrolls inside its box; scrolling mode stacks the pages.
  await page.getByRole('button', { name: 'Aumentar zoom' }).click();
  await page.getByRole('button', { name: 'Aumentar zoom' }).click();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Rolagem' }).click();
  await page.mouse.wheel(0, 3000);
  await expect(page.getByRole('heading', { name: /· p\. [2-9] de/ })).toBeVisible();
  await page.getByRole('button', { name: /^Zoom em \d+%, tocar para voltar a 100%$/ }).click();
  await page.getByRole('button', { name: 'Página', exact: true }).click();
  await page.getByRole('button', { name: 'Página anterior' }).click({ clickCount: 3 });
  await expect(page.locator('.textLayer').getByText(METADATA.journal).first()).toBeVisible({ timeout: 20000 });

  // Select the journal's name in the text layer, as a finger would.
  await page.locator('.textLayer').getByText(METADATA.journal).first().dblclick();
  await expect(page.getByRole('toolbar', { name: 'Marcar trecho' })).toBeVisible();
  await page.getByRole('button', { name: 'Marcar de azul' }).click();
  await expect(page.getByTestId('pdf-mark').first()).toBeVisible();
  // Choosing a mark in the list goes to its page, and the next back press leaves the PDF: the sheet left no step.
  await page.getByRole('button', { name: 'Marcações deste PDF' }).click();
  await page
    .getByRole('dialog', { name: 'Marcações deste PDF' })
    .getByRole('button', { name: /p\. \d+/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(150);
  await page.goBack();
  await expect(page).not.toHaveURL(/\/pdf/);
  // The link from a mark to its page is as large as a finger (Arca decision 11).
  const pageLink = await page
    .getByRole('link', { name: /^Página \d+$/ })
    .first()
    .boundingBox();
  expect(Math.min(pageLink.width, pageLink.height)).toBeGreaterThanOrEqual(44);
  await reachable(page);

  await page.goto('/#/sync');
  await syncNow(page);
  await expect(page.getByText(/Marcação nova ·/)).toBeVisible();
  const pending = await control(request, 'GET', 'pending');
  expect(pending.map((change) => change.entity)).toContain('highlights');

  await control(request, 'POST', 'apply');
  const { highlights } = await control(request, 'GET', 'state');
  expect(highlights).toHaveLength(1);
  expect(highlights[0].color).toBe('lightblue');
  expect(JSON.parse(highlights[0].position_data).boundingRect.pageNumber).toBeGreaterThan(0);
});

/** Opens the diary of the first synced project, as the person would. */
async function openDiary(page, request) {
  await pairAndSync(page, request);
  await page.getByRole('link', { name: 'Projetos' }).click();
  await page.getByRole('link', { name: /Revisão sistemática/ }).click();
  await page.getByRole('link', { name: 'Diário' }).click();
  await expect(page.getByLabel('Página de hoje')).toBeVisible();
}

test('the Android back button closes a sheet and leaves the screen under it where it was', async ({
  page,
  request,
}) => {
  await openDiary(page, request);
  const calendar = page.getByRole('dialog', { name: 'Escolher página do diário' });

  await page.getByRole('button', { name: 'Escolher outra página' }).click();
  await expect(calendar).toBeVisible();
  await page.goBack();

  await expect(calendar).toHaveCount(0);
  await expect(page).toHaveURL(/#\/projects\/\d+\/diary$/);
  await expect(page.getByLabel('Página de hoje')).toBeVisible();
});

test('closing a sheet with its X leaves no extra step: the next back press leaves the diary', async ({
  page,
  request,
}) => {
  await openDiary(page, request);
  const calendar = page.getByRole('dialog', { name: 'Escolher página do diário' });

  await page.getByRole('button', { name: 'Escolher outra página' }).click();
  await calendar.getByRole('button', { name: 'Fechar' }).click();
  await expect(calendar).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Escolher outra página' })).toBeFocused();
  await page.waitForTimeout(100);
  await page.goBack();

  await expect(page).not.toHaveURL(/#\/projects\/\d+\/diary$/);
});

test('the month arrows of the calendar stay where they are from one month to the next', async ({ page, request }) => {
  await openDiary(page, request);
  await page.getByRole('button', { name: 'Escolher outra página' }).click();
  const back = page.getByRole('button', { name: 'Mês anterior' });
  const month = page.getByRole('dialog').getByRole('heading', { level: 3 });

  const tops = new Set();
  const months = new Set();
  // A year has months of five and of six weeks.
  for (let step = 0; step < 12; step += 1) {
    tops.add(Math.round((await back.boundingBox()).y));
    months.add(await month.textContent());
    await back.click();
  }

  expect(months.size).toBe(12);
  expect(tops.size).toBe(1);
});

test('a sheet closes on Escape and keeps the focus inside while it is open', async ({ page, request }) => {
  await openDiary(page, request);
  const calendar = page.getByRole('dialog', { name: 'Escolher página do diário' });

  await page.getByRole('button', { name: 'Escolher outra página' }).click();
  await expect(calendar).toBeFocused();
  for (let presses = 0; presses < 40; presses += 1) await page.keyboard.press('Tab');
  expect(await calendar.evaluate((box) => box.contains(document.activeElement))).toBe(true);

  await page.keyboard.press('Escape');
  await expect(calendar).toHaveCount(0);
});

test('text typed in the diary and not saved is still there when the app is opened again', async ({ page, request }) => {
  await openDiary(page, request);
  await page.getByLabel('Página de hoje').fill('Escrito sem salvar');
  await expect(page.getByRole('status').filter({ hasText: 'Rascunho não salvo' })).toBeVisible();
  await page.waitForTimeout(700);

  await page.reload();
  await page.getByRole('link', { name: 'Diário' }).click();

  await expect(page.getByLabel('Página de hoje')).toHaveValue('Escrito sem salvar');
  await expect(page.getByRole('status').filter({ hasText: 'Rascunho não salvo' })).toBeVisible();
});

// Seen on a phone after #241: the diary's action bar sat on top of the bottom tabs until the page was scrolled.
/** What a finger would reach at the middle of each control, and how far the text box runs under the bar. */
const diaryReach = (page) =>
  page.evaluate(() => {
    const controls = [...document.querySelectorAll('.m-bottomnav__item, .m-diary__actions .m-button')];
    const covered = controls.filter((control) => {
      const box = control.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return !control.contains(hit);
    });
    const text = document.querySelector('.m-page-text').getBoundingClientRect();
    const bar = document.querySelector('.m-diary__bar').getBoundingClientRect();
    return { covered: covered.map((control) => control.textContent), overlap: Math.round(text.bottom - bar.top) };
  });

test('the diary opens with the bar above the tabs, neither covering the other', async ({ page, request }) => {
  // A phone's status bar and gesture area: without them the text box happens to leave room and nothing overlaps.
  const phone = await page.context().newCDPSession(page);
  await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 44, bottom: 24 } });
  await openDiary(page, request);

  const atOpening = await diaryReach(page);
  expect(atOpening.covered).toEqual([]);
  expect(atOpening.overlap).toBeLessThanOrEqual(0);

  // A page taller than the screen, so the bar has to stick: it stops above the tabs.
  const area = page.getByLabel('Página de hoje');
  await area.evaluate((box) => (box.style.height = '900px'));
  expect((await diaryReach(page)).covered).toEqual([]);
  await area.evaluate((box) => (box.style.height = ''));

  // A screen too short for both (phone on its side, small one with the keyboard open): the tabs stop being fixed and
  // end the page, so the bar does not have to climb over the line being typed (#248 review).
  await page.setViewportSize({ width: 412, height: 420 });
  await expect(page.locator('.m-bottomnav')).toHaveCSS('position', 'static');
  await area.click();
  await area.pressSequentially('um\ndois\ntrês\nquatro\ncinco\nseis');
  const lastLineUnderBar = await area.evaluate((box) => {
    const lineBottom = box.getBoundingClientRect().bottom - parseFloat(getComputedStyle(box).paddingBottom);
    return Math.round(lineBottom - document.querySelector('.m-diary__bar').getBoundingClientRect().top);
  });
  expect(lastLineUnderBar).toBeLessThanOrEqual(0);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect((await diaryReach(page)).covered).toEqual([]);
});
