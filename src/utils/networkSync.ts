import Peer, { type DataConnection } from 'peerjs';
import type { ActivityLogEntry, NetStatus } from '../types/pharmacy';
import { STORAGE_KEYS } from './storage';

export const NET_ID_PREFIX = 'sarita-shop-';

export const NET_SYNC_KEYS = [
  STORAGE_KEYS.AUTOSAVE_DRAFT,
  STORAGE_KEYS.ORDER_HISTORY,
  STORAGE_KEYS.ACTIVITY_LOG,
  STORAGE_KEYS.PENDING_SINCE,
  STORAGE_KEYS.NOT_RECEIVED_LOG,
] as const;

export type NetRole = 'host' | 'join' | null;

export type NetMessage =
  | { kind: 'full'; key: string; value: string | null; ts: number }
  | { kind: 'hist-delete'; orderNo: number; ts: number }
  | { kind: 'activity-add'; entry: ActivityLogEntry; ts: number };

export interface NetworkSyncCallbacks {
  onStatusChange: (status: NetStatus) => void;
  onRoleChange: (role: NetRole) => void;
  onHostCodeReady: (code: string, hint: string) => void;
  onToast: (msg: string) => void;
  onRemoteFull: (key: string, value: string | null, ts: number) => void;
  onRemoteHistDelete: (orderNo: number) => void;
  onRemoteActivityAdd: (entry: ActivityLogEntry) => void;
}

export function netRandomCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export class NetworkSyncClient {
  private peer: Peer | null = null;
  private channel: DataConnection | null = null;
  private role: NetRole = null;
  private callbacks: NetworkSyncCallbacks;

  constructor(callbacks: NetworkSyncCallbacks) {
    this.callbacks = callbacks;
  }

  isOpen(): boolean {
    return Boolean(this.channel && this.channel.open);
  }

  getRole(): NetRole {
    return this.role;
  }

  teardown(): void {
    try {
      this.channel?.close();
    } catch {
      // ignore
    }
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.channel = null;
    this.peer = null;
  }

  disconnect(): void {
    this.teardown();
    this.role = null;
    this.callbacks.onRoleChange(null);
    this.callbacks.onHostCodeReady('', '');
    this.callbacks.onStatusChange('idle');
  }

  startHost(): void {
    this.role = 'host';
    this.callbacks.onRoleChange('host');
    this.teardown();
    this.callbacks.onHostCodeReady('', 'Code taiyaar ho raha hai…');
    this.callbacks.onStatusChange('waiting');
    this.tryHostCode(netRandomCode(), 0);
  }

  private tryHostCode(code: string, attempt: number): void {
    if (this.role !== 'host') return;
    const peer = new Peer(`${NET_ID_PREFIX}${code}`, { debug: 0 });
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer) return;
      this.callbacks.onHostCodeReady(
        code,
        'Owner PC ke connect hone ka wait kar rahe hain…'
      );
    });

    peer.on('connection', (conn) => {
      if (this.channel) {
        try {
          conn.close();
        } catch {
          // already paired
        }
        return;
      }
      this.setupChannel(conn);
    });

    peer.on('error', (err) => {
      const errType = (err as { type?: string } | null)?.type;
      if (errType === 'unavailable-id' && attempt < 5) {
        try {
          peer.destroy();
        } catch {
          // ignore
        }
        this.tryHostCode(netRandomCode(), attempt + 1);
        return;
      }
      if (errType === 'network' || errType === 'server-error') {
        this.callbacks.onToast(
          'Internet connection check karein — pairing ke liye zaroori hai'
        );
      } else if (errType !== 'peer-unavailable') {
        this.callbacks.onToast('Session shuru nahi ho paaya — dobara try karein');
      }
      this.callbacks.onStatusChange('idle');
    });

    peer.on('disconnected', () => {
      try {
        peer.reconnect();
      } catch {
        // ignore
      }
    });
  }

  startJoin(codeInput: string): boolean {
    const code = codeInput.trim();
    if (!/^\d{6}$/.test(code)) {
      this.callbacks.onToast('Shop PC ka 6-digit code sahi se enter karein');
      return false;
    }
    this.role = 'join';
    this.callbacks.onRoleChange('join');
    this.teardown();
    this.callbacks.onStatusChange('waiting');

    const peer = new Peer({ debug: 0 });
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(`${NET_ID_PREFIX}${code}`, { reliable: true });
      this.setupChannel(conn);
    });

    peer.on('error', (err) => {
      const errType = (err as { type?: string } | null)?.type;
      if (errType === 'peer-unavailable') {
        this.callbacks.onToast(
          'Ye code sahi nahi hai ya Shop PC abhi ready nahi — dobara check karein'
        );
      } else if (errType === 'network' || errType === 'server-error') {
        this.callbacks.onToast(
          'Internet connection check karein — pairing ke liye zaroori hai'
        );
      } else {
        this.callbacks.onToast('Connect nahi ho paaya — dobara try karein');
      }
      this.callbacks.onStatusChange('idle');
    });
    return true;
  }

  private setupChannel(conn: DataConnection): void {
    this.channel = conn;
    conn.on('open', () => {
      this.callbacks.onStatusChange('connected');
      this.callbacks.onToast('Connected — dono PC ab sync mein hain');
      this.sendFullSync();
    });
    conn.on('close', () => {
      if (this.channel === conn) this.channel = null;
      this.callbacks.onStatusChange('disconnected');
      this.callbacks.onToast('Connection band ho gayi');
    });
    conn.on('error', () => {
      this.callbacks.onStatusChange('disconnected');
    });
    conn.on('data', (raw) => {
      try {
        const msg = (
          typeof raw === 'string' ? JSON.parse(raw) : raw
        ) as NetMessage | null;
        if (!msg || !msg.kind) return;
        if (msg.kind === 'full') {
          this.callbacks.onRemoteFull(msg.key, msg.value, msg.ts);
        } else if (msg.kind === 'hist-delete') {
          this.callbacks.onRemoteHistDelete(msg.orderNo);
        } else if (msg.kind === 'activity-add') {
          this.callbacks.onRemoteActivityAdd(msg.entry);
        }
      } catch {
        // ignore malformed packets
      }
    });
  }

  private send(msg: NetMessage): void {
    if (this.channel && this.channel.open) {
      try {
        this.channel.send(JSON.stringify(msg));
      } catch {
        // ignore
      }
    }
  }

  broadcastKey(key: string): void {
    if (!this.channel || !this.channel.open) return;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      raw = null;
    }
    this.send({ kind: 'full', key, value: raw, ts: Date.now() });
  }

  broadcastHistDelete(orderNo: number): void {
    this.send({ kind: 'hist-delete', orderNo, ts: Date.now() });
  }

  broadcastActivity(entry: ActivityLogEntry): void {
    this.send({ kind: 'activity-add', entry, ts: Date.now() });
  }

  sendFullSync(): void {
    for (const k of NET_SYNC_KEYS) {
      this.broadcastKey(k);
    }
  }
}
