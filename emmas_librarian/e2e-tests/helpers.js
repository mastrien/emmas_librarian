const { _electron: electron } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const electronBinary = require('electron');
const { isHeadlessRun } = require('./displayCheck');

function checkHeadless() {
  if (isHeadlessRun(process.env, process.platform)) {
    throw new Error(
      'Erro de Ambiente: Os testes E2E do Electron exigem um servidor de exibição gráfica (GUI) ativo (ou framebuffer virtual Xvfb em Linux/CI) para instanciar BrowserWindow. Execução interrompida de forma diagnóstica para evitar timeout.',
    );
  }
}

/**
 * Launches the built app on a fresh, empty data folder (emma.db, PDFs, settings) that is deleted on close,
 * so specs never read or write a real library and never see each other's data.
 * Pass `{ userDataDir }` to reuse a folder the spec owns (e.g. to relaunch after a restore); it is then kept.
 * E2E_SKIP_RELAUNCH stops backup restores from relaunching an Electron window the harness cannot control.
 */
async function launchApp(env = {}, { userDataDir } = {}) {
  checkHeadless();
  const dataDir = userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'emmas-e2e-'));
  const electronApp = await electron.launch({ args: appArgs(), env: appEnv(dataDir, env) });
  if (!userDataDir) electronApp.on('close', () => fs.rmSync(dataDir, { recursive: true, force: true }));
  return electronApp;
}

// E2E_ELECTRON_ARGS adds Chromium switches for shells where the default launch crashes the renderer
// (e.g. "--no-sandbox" when the parent process cannot host Chromium's sandbox).
function appArgs() {
  const mainPath = path.resolve(__dirname, '../dist-electron/adapters/electron/main.js');
  const extraArgs = (process.env.E2E_ELECTRON_ARGS ?? '').split(' ').filter(Boolean);
  return [mainPath, ...extraArgs];
}

const appEnv = (dataDir, env) => ({ ...process.env, E2E_USER_DATA_DIR: dataDir, E2E_SKIP_RELAUNCH: 'true', ...env });

/**
 * Runs the app on `userDataDir` until it exits by itself and returns everything it printed. For startups that
 * never open a window (the recovery boxes, answered by E2E_MOCK_RECOVERY_CHOICE, then quit). launchApp() cannot
 * be used there: its stdout listener is attached after the launch returns, and on Linux the app had already
 * printed and quit by then, so the output was empty.
 *
 * `execFileImpl` is the process launcher, replaced by a fake in the helper's own unit tests.
 *
 * `switches` are extra Chromium switches for this run.
 *
 * With `cliArgs` it runs one command of the app's CLI (#31) on that library instead: no window, JSON on stdout.
 *
 * Usage:
 *   const { code, signal, stdout } = await runAppUntilExit({ E2E_MOCK_RECOVERY_CHOICE: '0' }, { userDataDir });
 *   const listed = await runAppUntilExit({}, { userDataDir, cliArgs: ['projects:getAll'] });
 */
function runAppUntilExit(env, { userDataDir, cliArgs, switches = [], timeoutMs = 60000, execFileImpl = execFile }) {
  checkHeadless();
  // --remote-debugging-port is what marks a launch as automated, as Playwright's does (adapters/electron/userDataDir.ts).
  // A CLI run needs no mark: `cli` must be the first word after the switches, and the library comes from
  // E2E_USER_DATA_DIR.
  const args = cliArgs ? [...appArgs(), 'cli', ...cliArgs] : [...appArgs(), '--remote-debugging-port=0', ...switches];
  const options = { env: appEnv(userDataDir, env), timeout: timeoutMs };
  // code is the exit status (0 without an error), or e.g. 'ENOENT' if Electron could not start; signal is set
  // when the timeout killed it.
  return new Promise((resolve) => {
    execFileImpl(electronBinary, args, options, (error, stdout, stderr) =>
      resolve({ code: error?.code ?? 0, signal: error?.signal ?? null, stdout, stderr }),
    );
  });
}

async function dismissChangelog(window) {
  try {
    // Mark the running version as seen so the changelog never reopens over a later page. (A fixed old version
    // made it reappear whenever the layout remounted, e.g. when opening the reader.)
    await window
      .evaluate(async () => {
        localStorage.setItem('last_seen_version', await window.electronAPI.invoke('app:getVersion'));
      })
      .catch(() => {});

    const changelogBtn = window
      .locator('button')
      .filter({ hasText: /^(Entendido|Continuar)$/ })
      .first();
    if (await changelogBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await changelogBtn.click().catch(() => {});
      await window.waitForTimeout(300);
    }
  } catch {
    // Changelog modal not shown
  }
}

async function getFirstWindow(electronApp) {
  const window = await electronApp.firstWindow();
  window.on('console', (msg) => console.log(`BROWSER CONSOLE: ${msg.type()} - ${msg.text()}`));
  window.on('pageerror', (exception) => console.log(`BROWSER ERROR: ${exception}`));
  await window.waitForLoadState('domcontentloaded');
  window.on('dialog', async (dialog) => {
    await dialog.accept().catch(() => {});
  });
  await dismissChangelog(window);
  return window;
}

async function createProject(window, projectName) {
  await dismissChangelog(window);
  const newProjBtn = window.locator('a, button').filter({ hasText: 'Novo projeto' }).first();
  await newProjBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => null);
  const isNewProjBtnVisible = await newProjBtn.isVisible().catch(() => false);
  if (!isNewProjBtnVisible) {
    await navigateTo(window, 'Projetos');
  }
  await newProjBtn.click();
  await window.fill('input[placeholder^="Ex: Sistemas"]', projectName);
  await window.click('button[type="submit"]');
  await window.waitForURL(/.*\/projects\/\d+/);
}

// Modules live in the rail as icon links named by aria-label (redesign, board 150); projects are under "Início".
const RAIL_LINKS = {
  Projetos: 'Início',
  Início: 'Início',
  Agenda: 'Agenda',
  'Biblioteca de PDFs': 'Biblioteca de PDFs',
  Configurações: 'Configurações',
  'Perguntar aos projetos': 'Perguntar aos projetos',
};

// The release tests (release-tests/) also drive PUBLISHED versions, which have the old header with "Mais opções"
// and no rail: wait until either frame is on screen, then take the rail only when there is one.
async function hasModuleRail(window) {
  const rail = window.getByRole('navigation', { name: 'Módulos' });
  await window.locator('nav[aria-label="Módulos"], button[title^="Mais op"]').first().waitFor({ timeout: 15000 });
  return (await rail.count()) > 0;
}

async function navigateTo(window, label) {
  await dismissChangelog(window);
  if (RAIL_LINKS[label] && (await hasModuleRail(window))) {
    const rail = window.getByRole('navigation', { name: 'Módulos' });
    await rail.getByRole('link', { name: RAIL_LINKS[label], exact: true }).click();
    return;
  }
  // Case-sensitive, unlike a plain hasText: "Projetos" must not take the dashboard's "Perguntar aos projetos" (#53).
  const target = new RegExp(label);

  // Retry loop to handle DOM detachment from React re-renders during
  // async data loading (e.g. Dashboard's DeadlineBanner "Ver Agenda"
  // button gets detached when venue data finishes loading).
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const directLink = window.locator('a, button').filter({ hasText: target }).first();
      await directLink.waitFor({ state: 'visible', timeout: 3000 }).catch(() => null);
      if (await directLink.isVisible().catch(() => false)) {
        await directLink.click({ timeout: 5000 });
        return;
      }
    } catch {
      // Element was likely detached during a re-render; retry
      if (attempt < 2) {
        await window.waitForTimeout(500);
        continue;
      }
    }
  }

  // Published versions before the redesign: the modules sit in the "Mais opções" menu of the header.
  const moreBtn = window.locator('button[title^="Mais op"]').first();
  if ((await moreBtn.count()) === 0) {
    throw new Error(
      `navigateTo: no link or button with the text ${JSON.stringify(label)} and no rail module of that name`,
    );
  }
  await moreBtn.hover();
  await window.waitForTimeout(300);
  await window.locator('.menu-dropdown-item, a, button').filter({ hasText: target }).first().click();
}

/**
 * Opens a section of the settings from its list at the left (board 170); the older versions the release tests drive
 * have one long page with no list, where there is nothing to do.
 */
async function openSettingsSection(window, name) {
  if (!(await hasModuleRail(window))) return;
  const nav = window.getByRole('navigation', { name: 'Seções das configurações' });
  await nav.getByRole('link', { name }).click();
}

async function clickAddArticlesOption(window, optionText) {
  await dismissChangelog(window);
  const directBtn = window.locator('button').filter({ hasText: optionText }).first();
  if (await directBtn.isVisible().catch(() => false)) {
    await directBtn.click();
    return;
  }
  const addBtn = window.locator('button:has-text("Adicionar Artigos")').first();
  await addBtn.hover();
  await window.waitForTimeout(100);
  const menuItem = window.locator('.menu-dropdown-item, button').filter({ hasText: optionText }).first();
  await menuItem.click();
}

/**
 * Answers one of the app's own confirm/message windows (DialogProvider, Arca 103/134) and returns its message.
 * Native dialogs are accepted by getFirstWindow on their own; these are part of the page and must be clicked.
 *
 * Usage:
 *   await window.getByRole('button', { name: 'Criar Backup Completo' }).click();
 *   expect(await answerAppDialog(window, 'Backup criado', 'Entendi')).toContain('Backup completo criado');
 */
async function answerAppDialog(window, title, buttonName) {
  const dialog = window.getByRole('dialog', { name: title });
  await dialog.waitFor({ timeout: 15000 });
  const message = await dialog.locator('.app-dialog-message').textContent();
  await dialog.getByRole('button', { name: buttonName, exact: true }).click();
  return message;
}

module.exports = {
  launchApp,
  runAppUntilExit,
  getFirstWindow,
  createProject,
  navigateTo,
  openSettingsSection,
  clickAddArticlesOption,
  dismissChangelog,
  answerAppDialog,
};
