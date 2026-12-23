import http from 'http';
import { CommandRegistry } from '../../../core/commands/CommandRegistry';
import { RemoteGateway, type SyncRoutes } from '../../../core/remote/RemoteGateway';
import { gatewayListener } from './gatewayListener';
import { listenOnSavedPort, type SavedPort } from './listenOnSavedPort';
import { WEBVIEW_ORIGIN } from './syncCors';

const SYNC_PORT_KEY = 'remote_access_sync_port';
export const DEFAULT_SYNC_PORT = 47811;

/**
 * The plain-HTTP server that answers only the sync calls of the phone app. Everything on it is sealed by the secure
 * channel (or is a pairing proof that reveals nothing), so it needs no certificate; that is what lets the phone app
 * reach it, since a WebView does not accept a self-signed one. It serves no page and no command, and it does not
 * depend on the HTTPS server of the browser access.
 *
 * Usage:
 *   const listener = new PhoneSyncListener(settings, '0.0.0.0');
 *   await listener.start(phoneSync.routes());
 *   listener.port; // 47811
 */
export class PhoneSyncListener {
  private server: http.Server | null = null;
  private boundPort: number | null = null;

  constructor(
    private readonly settings: SavedPort['settings'],
    private readonly host: string,
  ) {}

  /** The port in use, or null while it is not listening. */
  get port(): number | null {
    return this.boundPort;
  }

  async start(sync: SyncRoutes): Promise<void> {
    if (this.server) return;
    const gateway = new RemoteGateway({
      commands: new CommandRegistry(),
      authenticate: () => null,
      sync,
      hideInternalErrors: true,
    });
    const server = http.createServer(gatewayListener(gateway, { syncCors: { allowedOrigins: [WEBVIEW_ORIGIN] } }));
    const { settings, host } = this;
    this.boundPort = await listenOnSavedPort(server, {
      settings,
      key: SYNC_PORT_KEY,
      fallback: DEFAULT_SYNC_PORT,
      host,
    });
    this.server = server;
  }

  stop(): void {
    this.server?.close();
    this.server?.closeAllConnections();
    this.server = null;
    this.boundPort = null;
  }
}
