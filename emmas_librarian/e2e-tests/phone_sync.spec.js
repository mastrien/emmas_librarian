const fs = require('fs');
const os = require('os');
const path = require('path');
const { webcrypto, randomUUID } = require('crypto');
const { test, expect } = require('@playwright/test');
const { launchApp, getFirstWindow, createProject, navigateTo, openSettingsSection } = require('./helpers');
// The phone app's own code, without its screens: what runs on a real phone, over real HTTP.
const { WebCryptoProvider } = require('../core/sync/crypto/WebCryptoProvider');
const { LocalLibrary } = require('../mobile/src/local/LocalLibrary');
const { HttpSyncTransport } = require('../mobile/src/sync/HttpSyncTransport');
const { PhoneSyncClient } = require('../mobile/src/sync/PhoneSyncClient');
const { identityOf, pairPhone, parseScannedOffer } = require('../mobile/src/sync/phonePairing');

const phoneCrypto = new WebCryptoProvider(webcrypto);
const noStorage = { loadIdentity: async () => null, saveIdentity: async () => undefined };

/** A phone paired from the text of the QR code: its copy of the library and the client that syncs it. */
async function newPhone(qrText) {
  // The computer offers its address on the network (see lanAddresses); the spec stays on loopback, which every machine has.
  const offer = { ...parseScannedOffer(qrText), address: '127.0.0.1' };
  const desktop = await pairPhone(phoneCrypto, offer, 'Celular do E2E', noStorage);
  const library = LocalLibrary.empty(desktop.deviceId, { now: () => new Date().toISOString(), newUuid: randomUUID });
  const client = new PhoneSyncClient(phoneCrypto, identityOf(desktop), library, new HttpSyncTransport(desktop.baseUrl));
  return { library, client };
}

async function openPhoneSettings(window) {
  await navigateTo(window, 'Configurações');
  await openSettingsSection(window, 'Acesso pelo celular');
}

// The app is closed and opened in the middle: the phone keeps the address and the key of the first pairing.
test('F-22 the phone app pairs by QR code, and its changes enter the library only when confirmed', async () => {
  test.setTimeout(150000);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'emmas-e2e-phone-'));
  let app = await launchApp({}, { userDataDir });
  try {
    let window = await getFirstWindow(app);
    await createProject(window, 'Tese pelo celular');
    await openPhoneSettings(window);
    await window.getByRole('checkbox').check();
    await window.getByRole('button', { name: 'Parear um celular para sincronizar' }).click({ timeout: 20000 });
    await expect(window.getByAltText('Código QR de pareamento para sincronizar')).toBeVisible();
    // The spec cannot read the QR image, so it asks for the text with the same call the screen makes.
    const invite = await window.evaluate(() => window.electronAPI.invoke('remoteAccess:startSyncPairing'));
    const phone = await newPhone(invite.url);

    await phone.client.sync();
    const [project] = phone.library.rows('projects');
    expect(project.name).toBe('Tese pelo celular');

    await app.close();
    app = await launchApp({}, { userDataDir });
    window = await getFirstWindow(app);
    phone.library.create('project_diary', {
      project_id: project.uuid,
      entry_date: '2026-12-20',
      content: 'Escrito no celular',
    });
    await phone.client.sync();

    const pagesOf = () =>
      window.evaluate(async () => {
        const [first] = await window.electronAPI.invoke('projects:getAll');
        return (await window.electronAPI.invoke('diary:getAll', first.id)).map((page) => page.content);
      });
    expect(await pagesOf()).toEqual([]);
    await openPhoneSettings(window);
    await expect(window.getByText('Celular do E2E')).toBeVisible();
    await expect(window.getByLabel('Adicionar: Escrito no celular')).toBeChecked();
    await window.getByRole('button', { name: 'Aplicar 1' }).click();
    await expect(window.getByText('Nenhuma alteração do celular aguardando.')).toBeVisible();
    expect(await pagesOf()).toEqual(['Escrito no celular']);
  } finally {
    await app.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});
