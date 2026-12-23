import https from 'https';
import type {
  PendingPhoneChange,
  PhoneChangeDecision,
  RemoteAccessStatus,
  RemotePairingInvite,
  SyncPairingInvite,
} from '../../../src/types/remoteAccess';
import type { CommandRegistry } from '../../../core/commands/CommandRegistry';
import type { SecretStore } from '../../../core/ports/SecretStore';
import { PairedDevices } from '../../../core/remote/PairedDevices';
import { PairingDesk } from '../../../core/remote/PairingDesk';
import { RemoteGateway } from '../../../core/remote/RemoteGateway';
import { gatewayListener } from './gatewayListener';
import { staticSiteIn, type StaticSite } from './staticSite';
import { loadTlsIdentity, type CertificateIssuer, type TlsIdentity } from './tlsIdentity';
import type { QrEncoder } from './qrEncoder';
import type { LibrarySyncParts } from '../../../core/sync/LibrarySync';
import { PhoneSyncAccess } from './PhoneSyncAccess';
import { PhoneSyncListener } from './PhoneSyncListener';
import { listenOnSavedPort } from './listenOnSavedPort';

/** Where the choice and the port are remembered: the library's settings. */
export interface RemoteAccessSettings {
  getSetting(key: string): string | null;
  setSetting(key: string, value: string): void;
}

export interface RemoteAccessHost {
  /** False in a published build while the phone access is in development: the server never starts, whatever was saved. */
  offered: boolean;
  commands: CommandRegistry;
  userData: string;
  secrets: SecretStore;
  settings: RemoteAccessSettings;
  issueCertificate: CertificateIssuer;
  encodeQr: QrEncoder;
  /** IPv4 addresses of this computer on the local network, asked each time (they change with the network). */
  addresses: () => string[];
  /** Interface the server listens on; every interface by default, loopback in tests. */
  bindHost?: string;
  /** Folder of the built mobile client; without one, the address answers a page saying what it is. */
  siteDir?: string | null;
  /** The sync side of the open library; without it, no phone sync. */
  syncParts?: () => LibrarySyncParts;
  /** Stops change capture and empties the log when the phone is unpaired (#212). */
  suspendSync?: () => void;
}

const ENABLED_KEY = 'remote_access_enabled';
const PORT_KEY = 'remote_access_port';
export const DEFAULT_REMOTE_PORT = 47810;

const LANDING_PAGE = `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Emma's Librarian</title>
<body style="font-family: system-ui, sans-serif; margin: 2rem; line-height: 1.5">
<h1>Emma's Librarian</h1><p>O acesso pelo celular está ligado neste computador, mas esta instalação não traz a
tela para celular.</p></body></html>`;

const landingOnly: StaticSite = (pathname) =>
  pathname === '/' ? { status: 200, contentType: 'text/html; charset=utf-8', body: LANDING_PAGE } : null;

/**
 * What the desktop app opens on the local network (#32), off until the person turns it on: the port of the phone sync
 * (PhoneSyncListener) and the HTTPS server of the browser access, with a self-signed certificate and one token per
 * paired phone. Each one starts and fails on its own. This class owns their lifecycle; what a phone may do is decided
 * in core/remote.
 *
 * Usage:
 *   const remote = new RemoteAccessService({ commands, userData, secrets, settings: db, ... });
 *   await remote.startIfEnabled();
 *   const invite = await remote.startPairing(); // show invite.qrSvg
 */
export class RemoteAccessService {
  private readonly devices: PairedDevices;
  private readonly desk = new PairingDesk();
  private server: https.Server | null = null;
  private identity: TlsIdentity | null = null;
  private port: number | null = null;
  private error: string | null = null;
  private syncError: string | null = null;
  private readonly phoneSync: PhoneSyncAccess;
  private readonly syncListener: PhoneSyncListener;

  constructor(private readonly host: RemoteAccessHost) {
    this.devices = new PairedDevices(host.userData);
    this.phoneSync = new PhoneSyncAccess(host);
    this.syncListener = new PhoneSyncListener(host.settings, this.bindHost());
  }

  private bindHost(): string {
    return this.host.bindHost ?? '0.0.0.0';
  }

  private isEnabled(): boolean {
    return this.host.offered && this.host.settings.getSetting(ENABLED_KEY) === 'true';
  }

  status(): RemoteAccessStatus {
    return {
      enabled: this.isEnabled(),
      running: this.server !== null,
      port: this.port,
      addresses: this.host.addresses(),
      fingerprint: this.identity?.fingerprint ?? null,
      devices: this.devices.list(),
      syncDevice: this.phoneSync.device(),
      syncPort: this.syncListener.port,
      error: this.error,
      syncError: this.syncError,
    };
  }

  /** Starts what the person left on; a failure is reported in the status, never thrown. */
  async startIfEnabled(): Promise<RemoteAccessStatus> {
    if (!this.isEnabled()) return this.status();
    // The sync first: the phone app must not wait for, or fall with, the certificate of the browser access.
    this.syncError = await this.attempt('Phone sync', () => this.startSync());
    if (!this.server) this.error = await this.attempt('LAN server', () => this.startBrowserAccess());
    return this.status();
  }

  /** Runs one start and answers why it failed, or null. */
  private async attempt(what: string, start: () => Promise<void>): Promise<string | null> {
    try {
      await start();
      return null;
    } catch (failure) {
      console.error(`${what} failed to start:`, failure);
      return failure instanceof Error ? failure.message : String(failure);
    }
  }

  async setEnabled(enabled: boolean): Promise<RemoteAccessStatus> {
    this.host.settings.setSetting(ENABLED_KEY, enabled ? 'true' : 'false');
    if (!enabled) this.stop();
    return this.startIfEnabled();
  }

  private async startSync(): Promise<void> {
    const routes = this.phoneSync.routes();
    if (routes) await this.syncListener.start(routes);
  }

  private async startBrowserAccess(): Promise<void> {
    const hosts = [...this.host.addresses(), 'localhost', '127.0.0.1'];
    const { userData, secrets, settings, issueCertificate: issue } = this.host;
    const identity = await loadTlsIdentity({ userData, secrets, issue, hosts });
    const site = this.host.siteDir ? staticSiteIn(this.host.siteDir) : landingOnly;
    const listener = gatewayListener(this.gateway(), { site });
    const server = https.createServer({ key: identity.key, cert: identity.cert }, listener);
    const saved = { settings, key: PORT_KEY, fallback: DEFAULT_REMOTE_PORT, host: this.bindHost() };
    this.port = await listenOnSavedPort(server, saved);
    this.identity = identity;
    this.server = server;
  }

  private gateway(): RemoteGateway {
    return new RemoteGateway({
      commands: this.host.commands,
      authenticate: (token) => {
        const device = this.devices.authenticate(token);
        return device ? { kind: 'device', deviceId: device.id } : null;
      },
      pairing: { desk: this.desk, devices: this.devices },
      sync: this.phoneSync.routes(),
      hideInternalErrors: true,
    });
  }

  /** Opens a one-time pairing code and answers what the desktop shows for the phone to read. */
  async startPairing(): Promise<RemotePairingInvite> {
    const { address, port, fingerprint } = this.requireRunning();
    const { code, expiresAt } = this.desk.open();
    // The code travels in the fragment, which browsers never send to the server or write in its logs.
    const url = `https://${address}:${port}/#pair=${code}`;
    return { url, expiresAt, fingerprint, qrSvg: await this.host.encodeQr(url) };
  }

  private requireRunning(): { address: string; port: number; fingerprint: string } {
    const address = this.host.addresses()[0];
    if (!this.server || !this.identity || !this.port || !address) {
      throw new Error(
        `[ERR_REMOTE_NOT_RUNNING] O acesso pelo celular não está ativo ou este computador não está em uma rede. Offending value: running=${this.server !== null}, address=${address ?? 'nenhum'}. Expected shape: servidor ligado e um endereço IPv4 na rede local.`,
      );
    }
    return { address, port: this.port, fingerprint: this.identity.fingerprint };
  }

  /** Opens a one-time offer for encrypted sync and answers what the desktop shows for the phone to read. */
  async startSyncPairing(): Promise<SyncPairingInvite> {
    const address = this.host.addresses()[0];
    const syncPort = this.syncListener.port;
    if (!syncPort || !address) {
      throw new Error(
        `[ERR_SYNC_NOT_RUNNING] A sincronização com o celular não está ativa ou este computador não está em uma rede. Offending value: syncPort=${syncPort ?? 'nenhuma'}, address=${address ?? 'nenhum'}. Expected shape: porta de sincronização aberta e um endereço IPv4 na rede local.`,
      );
    }
    // `port` is required by the phone apps already installed, which then use `syncPort`.
    const { url, expiresAt } = await this.phoneSync.offerUrl(address, this.port ?? syncPort, syncPort);
    return { url, expiresAt, qrSvg: await this.host.encodeQr(url) };
  }

  revokeSyncDevice(): RemoteAccessStatus {
    this.phoneSync.revoke();
    return this.status();
  }

  listPhoneChanges(): PendingPhoneChange[] {
    return this.phoneSync.listPending();
  }

  applyPhoneChanges(opIds: string[]): PhoneChangeDecision[] {
    return this.phoneSync.apply(opIds);
  }

  rejectPhoneChanges(opIds: string[]): PhoneChangeDecision[] {
    return this.phoneSync.reject(opIds);
  }

  cancelPairing(): void {
    this.desk.cancel();
  }

  revokeDevice(id: string): RemoteAccessStatus {
    this.devices.revoke(id);
    return this.status();
  }

  stop(): void {
    this.desk.cancel();
    this.server?.close();
    this.server?.closeAllConnections();
    this.server = null;
    this.port = null;
    this.syncListener.stop();
    this.error = null;
    this.syncError = null;
  }
}
