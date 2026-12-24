import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setupIpcRegistries } from '../ipcRegistries';
import { resetIpcHarness, harness } from './fakes/ipcHarness';

vi.mock('electron', () => import('./fakes/ipcHarness').then((h) => h.electronModule));
vi.mock('fs', () => import('./fakes/ipcHarness').then((h) => h.fsModule));
vi.mock('../../../../core/database/DatabaseAdapter', () =>
  import('./fakes/ipcHarness').then((h) => h.databaseAdapterModule),
);
vi.mock('../../../../core/database/ScientificVenueRepository', () =>
  import('./fakes/ipcHarness').then((h) => h.venueRepositoryModule),
);
vi.mock('../../../../core/database/SyncService', () => import('./fakes/ipcHarness').then((h) => h.syncServiceModule));
vi.mock('../../../../core/services/SearchOrchestrator', () =>
  import('./fakes/ipcHarness').then((h) => h.searchOrchestratorModule),
);
vi.mock('../../../../core/services/QueryTranslator', () =>
  import('./fakes/ipcHarness').then((h) => h.queryTranslatorModule),
);
vi.mock('../../../../core/services/ApiIntegrator', () =>
  import('./fakes/ipcHarness').then((h) => h.apiIntegratorModule),
);
vi.mock('../../../../core/services/ExportService', () =>
  import('./fakes/ipcHarness').then((h) => h.exportServiceModule),
);

describe('phone access in the composition root', () => {
  beforeEach(resetIpcHarness);

  it.each([
    ['a published build', true, 'true'],
    ['a published build', true, null],
    ['a development run', false, 'true'],
  ])('%s (packaged: %s) follows what the person chose: %s', (_name, isPackaged, saved) => {
    Object.assign(harness.app, { isPackaged });
    harness.db.getSetting.mockImplementation((key: string) => (key === 'remote_access_enabled' ? saved : null));

    const { remoteAccess } = setupIpcRegistries();

    expect(remoteAccess.status().enabled).toBe(saved === 'true');
  });
});
