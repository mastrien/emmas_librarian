/** The phone sync of this computer: whether it listens on the local network, and who is paired. */
export interface RemoteAccessStatus {
  /** What the person chose; it may still have failed to start (see `error`). */
  enabled: boolean;
  /** The port the phone app syncs through, or null while it is not listening. */
  port: number | null;
  /** IPv4 addresses of this computer on the local network. */
  addresses: string[];
  /** The paired phone, if any (one per computer). */
  syncDevice: RemoteSyncDevice | null;
  error: string | null;
}

/** The phone paired for sync, and the code both screens show so the person can check it is the same one. */
export interface RemoteSyncDevice {
  deviceId: string;
  deviceName: string;
  pairedAt: number;
  /** The phone's key is stored as plain text because this computer has no system vault (#210); the screen warns. */
  keyInClear: boolean;
  /** Shown right after pairing; null when it was not paired in this run. */
  verificationCode: string | null;
}

/** A change a phone made, waiting for the person to confirm it on the computer. */
export interface PendingPhoneChange {
  opId: string;
  entity: string;
  kind: 'insert' | 'update' | 'delete';
  /** What the phone sent (columns of the row), or null for a delete. */
  fields: { [column: string]: string | number | null } | null;
  /** The row as it is now on this computer (for a new diary page, the one it replaces), or null when there is none. */
  current: { [column: string]: string | number | null } | null;
  /** The pending addition this change follows, when its row is not on this computer yet. */
  addition: { [column: string]: string | number | null } | null;
  /** An answer in a category, in words (`null` in `now` and `sent` is an empty one); null for any other change. */
  answer: { article: string; category: string; now: string | null; sent: string | null } | null;
  changedAt: string;
}

export interface PhoneChangeDecision {
  opId: string;
  status: 'applied' | 'rejected' | 'skipped';
  reason: string | null;
}

/** What the desktop shows for a phone to pair: valid once, for a few minutes. */
export interface SyncPairingInvite {
  url: string;
  expiresAt: string;
  /** The URL as a QR code (SVG markup). */
  qrSvg: string;
}
