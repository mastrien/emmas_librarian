import { ipcMain, app, dialog, BrowserWindow } from 'electron';
import path from 'path';
import { DatabaseAdapter } from '../../../core/database/DatabaseAdapter';
import { buildLibraryCommands } from '../../../core/commands/libraryCommands';
import { appPathsIn, type AppPaths } from '../../../core/ports/AppPaths';
import { UpdateSafetyService } from '../services/UpdateSafetyService';
import { UpdateManager } from '../services/UpdateManager';
import { NoopAppUpdater } from '../services/NoopAppUpdater';
import type { IAppUpdater } from '../services/UpdateTypes';
import { SafeStorageSecretStore } from '../ports/SafeStorageSecretStore';
import { NativeFilePicker, type FilePicker } from '../ports/FilePicker';
import { PRINT_WINDOW, printHtmlWith } from '../ports/htmlPdf';
import { electronAppRuntime } from '../ports/electronAppRuntime';
import { scheduleStartupBackup } from '../startupBackup';
import { exposeCommandsOverIpc } from './exposeCommandsOverIpc';
import { registerWindowHandlers } from './handlers/windowHandlers';
import { registerDialogHandlers } from './handlers/dialogHandlers';
import { registerExternalDocumentHandlers } from './handlers/externalDocumentHandlers';
import { registerUpdateHandlers } from './handlers/updateHandlers';
import { registerRemoteAccessHandlers } from './handlers/remoteAccessHandlers';
import { RemoteAccessService } from '../remote/RemoteAccessService';
import { issueSelfSigned } from '../remote/tlsIdentity';
import { encodeQrSvg } from '../remote/qrEncoder';
import { lanAddresses } from '../remote/lanAddresses';
import { firstSiteDir } from '../remote/staticSite';
import type { CommandRegistry } from '../../../core/commands/CommandRegistry';

export interface IpcRegistriesDeps {
  db?: DatabaseAdapter;
  safetyService?: UpdateSafetyService;
  updater?: IAppUpdater;
  updateManager?: UpdateManager;
  restartApp?: () => void;
  picker?: FilePicker;
}

export interface IpcRegistriesResult {
  db: DatabaseAdapter;
  /** The core's commands, for the transports main.ts starts beside IPC (the CLI's local channel). */
  commands: CommandRegistry;
  /** Built here, started by main.ts: nothing listens on the network until `startIfEnabled`. */
  remoteAccess: RemoteAccessService;
  safetyService: UpdateSafetyService;
  updateManager: UpdateManager;
}

/**
 * Composition root of the main process: opens the library, lets the core build its commands and
 * exposes them over IPC, then adds what only the desktop app has (dialogs, window, updater).
 * Every IPC handler is registered exactly once.
 *
 * Usage (adapters/electron/main.ts):
 *   app.whenReady().then(() => { const { db, updateManager, safetyService } = setupIpcRegistries({ updater: autoUpdater }); createWindow(); });
 */
export function setupIpcRegistries(deps?: IpcRegistriesDeps): IpcRegistriesResult {
  const paths = appPathsIn(app.getPath('userData'));
  const db = deps?.db || new DatabaseAdapter(paths.dbPath, new SafeStorageSecretStore());
  try {
    return registerLibraryServices(db, paths, deps);
  } catch (err) {
    // An open library file stays locked on Windows, which would make the startup recovery's restore fail.
    if (!deps?.db) closeQuietly(db);
    throw err;
  }
}

function closeQuietly(db: DatabaseAdapter): void {
  try {
    db.close();
  } catch (err) {
    console.error('Could not close the library after a failed startup:', err);
  }
}

function registerLibraryServices(db: DatabaseAdapter, paths: AppPaths, deps?: IpcRegistriesDeps): IpcRegistriesResult {
  const runtime = electronAppRuntime(deps?.restartApp);
  const picker = deps?.picker || new NativeFilePicker(dialog, process.env);
  const { commands, autoBackups } = buildLibraryCommands(db, { paths, runtime, env: process.env });
  scheduleStartupBackup(autoBackups);
  exposeCommandsOverIpc(ipcMain, commands, picker);
  registerWindowHandlers(ipcMain);
  registerDialogHandlers(
    ipcMain,
    picker,
    printHtmlWith(() => new BrowserWindow(PRINT_WINDOW)),
  );
  registerExternalDocumentHandlers(ipcMain);
  const remoteAccess = lanAccessFor(db, paths, commands);
  registerRemoteAccessHandlers(ipcMain, remoteAccess);
  return { db, commands, remoteAccess, ...registerAppUpdate(db, paths, deps) };
}

function lanAccessFor(db: DatabaseAdapter, paths: AppPaths, commands: CommandRegistry): RemoteAccessService {
  return new RemoteAccessService({
    // Not ready to be published; the settings section only announces it in the same builds (PhoneSettings.tsx).
    offered: !app.isPackaged,
    commands,
    userData: paths.userData,
    secrets: new SafeStorageSecretStore(),
    settings: db,
    issueCertificate: issueSelfSigned,
    encodeQr: encodeQrSvg,
    addresses: lanAddresses,
    syncParts: () => db.librarySync.parts(),
    suspendSync: () => db.librarySync.suspend(),
    // Packaged, the mobile client sits beside dist/; in development it is where `npm run build:mobile` leaves it.
    siteDir: firstSiteDir([path.join(app.getAppPath(), 'dist-mobile'), path.join(process.cwd(), 'dist-mobile')]),
  });
}

function registerAppUpdate(db: DatabaseAdapter, paths: AppPaths, deps?: IpcRegistriesDeps) {
  const { userData, dbPath, backupsDir } = paths;
  const safetyService = deps?.safetyService || new UpdateSafetyService(db, dbPath, backupsDir, userData);
  const updater = deps?.updater || new NoopAppUpdater();
  const updateManager = deps?.updateManager || new UpdateManager(updater, safetyService);
  registerUpdateHandlers(ipcMain, updateManager, safetyService, deps?.restartApp);
  return { safetyService, updateManager };
}
