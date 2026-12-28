const { test, expect } = require('@playwright/test');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const {
  launchApp,
  runAppUntilExit,
  getFirstWindow,
  createProject,
  navigateTo,
  openSettingsSection,
  answerAppDialog,
} = require('./helpers');

/**
 * Recovery after an update, through the real main process (main.ts and preload are not covered by unit
 * tests). There is no update server under E2E, so the spec writes what an update leaves behind itself:
 * the gzipped pre-update snapshot and update_state.json, in the same shape UpdateSafetyService writes them.
 */
function workspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'playwright-update-recovery-'));
  const dataDir = path.join(root, 'app-data');
  fs.mkdirSync(dataDir);
  return {
    dataDir,
    dbPath: path.join(dataDir, 'emma.db'),
    backupsDir: path.join(dataDir, 'backups'),
    statePath: path.join(dataDir, 'update_state.json'),
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

/** Launches on the workspace, creates a project, and returns the running version; the app is closed after. */
async function createLibraryWithProject(ws, projectName) {
  const app = await launchApp({}, { userDataDir: ws.dataDir });
  try {
    const window = await getFirstWindow(app);
    await createProject(window, projectName);
    return await app.evaluate(({ app: electronApp }) => electronApp.getVersion());
  } finally {
    await app.close();
  }
}

function takePreUpdateSnapshot(ws) {
  // The app checkpoints the WAL on close; a leftover WAL would mean the snapshot misses rows.
  expect(fs.existsSync(`${ws.dbPath}-wal`) && fs.statSync(`${ws.dbPath}-wal`).size > 0).toBe(false);
  fs.mkdirSync(ws.backupsDir, { recursive: true });
  const snapshotPath = path.join(ws.backupsDir, 'pre_update_0.0.1_1000000000000.db.gz');
  fs.writeFileSync(snapshotPath, zlib.gzipSync(fs.readFileSync(ws.dbPath)));
  return snapshotPath;
}

// A verified update only offers the Settings restore for a while (snapshotRestoreWindow.ts), so the
// recorded update is dated now, as a real one just installed would be.
function recordUpdate(ws, { status, targetVersion, snapshotPath }) {
  const state = { status, fromVersion: '0.0.1', targetVersion, snapshotPath, timestamp: Date.now() };
  fs.writeFileSync(ws.statePath, JSON.stringify(state, null, 2));
}

/** Accepts connections and never answers, so a page asked from it loads forever without failing. */
async function silentServer() {
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('error', () => undefined);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const stop = () => {
    sockets.forEach((socket) => socket.destroy());
    server.close();
  };
  return { port: server.address().port, stop };
}

const readState = (ws) => JSON.parse(fs.readFileSync(ws.statePath, 'utf-8'));
const preRestoreCopies = (ws) => fs.readdirSync(ws.backupsDir).filter((name) => /^pre_restore_\d+\.db\.gz$/.test(name));

async function expectProjects(ws, { present, absent }) {
  const app = await launchApp({}, { userDataDir: ws.dataDir });
  try {
    const window = await getFirstWindow(app);
    await navigateTo(window, 'Projetos');
    await expect(window.getByText(present, { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(window.getByText(absent, { exact: true })).toHaveCount(0);
  } finally {
    await app.close();
  }
}

test.describe('Recovery after an update', () => {
  // Three to four launches per test.
  test.setTimeout(180000);

  test('U-01 a library the new version cannot open is restored from the pre-update snapshot', async () => {
    const ws = workspace();
    try {
      const version = await createLibraryWithProject(ws, 'Antes da Atualização');
      const snapshotPath = takePreUpdateSnapshot(ws);
      recordUpdate(ws, { status: 'pending_verification', targetVersion: version, snapshotPath });
      // What the failed update left: a file SQLite refuses to open.
      const broken = Buffer.from('not a sqlite database, written by a failed update');
      fs.writeFileSync(ws.dbPath, broken);

      // Choice 0 = "Restaurar Dados Anteriores": restore, confirm, quit; no window is ever opened.
      const run = await runAppUntilExit({ E2E_MOCK_RECOVERY_CHOICE: '0' }, { userDataDir: ws.dataDir });

      expect({ code: run.code, signal: run.signal }).toEqual({ code: 0, signal: null });
      expect(run.stdout).toContain("[E2E recovery dialog] Emma's Librarian - Erro de Atualização");
      expect(run.stdout).toContain('[E2E recovery dialog] Restauração Concluída');
      expect(readState(ws)).toMatchObject({ status: 'failed', rolledBack: true });
      const [copy] = preRestoreCopies(ws);
      expect(zlib.gunzipSync(fs.readFileSync(path.join(ws.backupsDir, copy)))).toEqual(broken);
      await expectProjects(ws, { present: 'Antes da Atualização', absent: 'nunca existiu' });
    } finally {
      ws.cleanup();
    }
  });

  test('U-02 "Restaurar Dados do Snapshot" in Settings brings back the library from before the update', async () => {
    const ws = workspace();
    try {
      const version = await createLibraryWithProject(ws, 'Antes da Atualização');
      const snapshotPath = takePreUpdateSnapshot(ws);
      recordUpdate(ws, { status: 'verified', targetVersion: version, snapshotPath });

      const app = await launchApp({}, { userDataDir: ws.dataDir });
      const window = await getFirstWindow(app);
      await createProject(window, 'Depois da Atualização');
      await navigateTo(window, 'Configurações');
      await openSettingsSection(window, 'Atualizações');
      const exited = app.waitForEvent('close');
      // The question is the app's own window; confirming restores and exits (relaunch is left to the test).
      await window.getByRole('button', { name: 'Restaurar Dados do Snapshot Pré-Atualização' }).click();
      await answerAppDialog(window, 'Restaurar snapshot', 'Restaurar snapshot');
      await exited;

      expect(readState(ws)).toMatchObject({ status: 'failed', rolledBack: true });
      const [copy] = preRestoreCopies(ws);
      // The replaced library is kept: its pages still hold the project created after the update.
      expect(zlib.gunzipSync(fs.readFileSync(path.join(ws.backupsDir, copy))).includes('Depois da Atualização')).toBe(
        true,
      );
      await expectProjects(ws, { present: 'Antes da Atualização', absent: 'Depois da Atualização' });
    } finally {
      ws.cleanup();
    }
  });

  test('U-03 a version whose window does not load says so, instead of looking like an app that never opens (#21)', async () => {
    const ws = workspace();
    try {
      const version = await createLibraryWithProject(ws, 'Antes da Atualização');
      const snapshotPath = takePreUpdateSnapshot(ws);
      recordUpdate(ws, { status: 'pending_verification', targetVersion: version, snapshotPath });

      // The page's address leads nowhere, as a damaged installation's would. Choice 0 = "Sair".
      const run = await runAppUntilExit(
        { E2E_MOCK_RECOVERY_CHOICE: '0' },
        { userDataDir: ws.dataDir, switches: ['--host-resolver-rules=MAP localhost 127.0.0.1:9'] },
      );

      expect({ code: run.code, signal: run.signal }).toEqual({ code: 0, signal: null });
      expect(run.stdout).toContain('O problema é no programa, não nos seus dados');
      expect(readState(ws)).toMatchObject({ status: 'failed', windowPending: true });
      expect(preRestoreCopies(ws)).toEqual([]);

      await expectProjects(ws, { present: 'Antes da Atualização', absent: 'nunca existiu' });
      expect(readState(ws)).toMatchObject({ status: 'verified' });
      expect(readState(ws)).not.toHaveProperty('windowPending');
    } finally {
      ws.cleanup();
    }
  });

  test('U-04 a window stuck while it loads offers the recovery, and going back does not verify the update', async () => {
    const ws = workspace();
    const server = await silentServer();
    try {
      const version = await createLibraryWithProject(ws, 'Antes da Atualização');
      const snapshotPath = takePreUpdateSnapshot(ws);
      recordUpdate(ws, { status: 'pending_verification', targetVersion: version, snapshotPath });

      // The app waits 60 s for the page before it speaks up.
      const run = await runAppUntilExit(
        { E2E_MOCK_RECOVERY_CHOICE: '0' },
        {
          userDataDir: ws.dataDir,
          switches: [`--host-resolver-rules=MAP localhost 127.0.0.1:${server.port}`],
          timeoutMs: 110000,
        },
      );

      expect({ code: run.code, signal: run.signal }).toEqual({ code: 0, signal: null });
      expect(run.stdout).toContain('did not finish loading');
      expect(readState(ws)).toMatchObject({ status: 'failed', windowPending: true });

      // The person installs the previous version: this same program, once the record says it is the one replaced.
      const wentBack = { ...readState(ws), fromVersion: version, targetVersion: '999.0.0' };
      fs.writeFileSync(ws.statePath, JSON.stringify(wentBack, null, 2));
      await expectProjects(ws, { present: 'Antes da Atualização', absent: 'nunca existiu' });
      expect(readState(ws)).toEqual(wentBack);
    } finally {
      server.stop();
      ws.cleanup();
    }
  });
});
