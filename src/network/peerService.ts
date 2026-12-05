import Peer, { DataConnection } from 'peerjs';
import { NetMessage } from '../types/game';

const ROOM_PREFIX = 'augrps-v1-';

export function generateRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export interface PeerCallbacks {
  onRoomCreated?: (roomCode: string) => void;
  onConnected: () => void;
  onMessage: (msg: NetMessage) => void;
  onDisconnected: () => void;
  onError: (message: string) => void;
}

export class PeerSession {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private callbacks: PeerCallbacks;
  private destroyed = false;
  private pendingOutbox: NetMessage[] = [];

  constructor(callbacks: PeerCallbacks) {
    this.callbacks = callbacks;
  }

  public createRoom(attempt = 0): void {
    if (this.destroyed) return;
    const code = generateRoomCode();
    const peerId = `${ROOM_PREFIX}${code}`;

    const peer = new Peer(peerId, {
      debug: 0,
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.destroyed) return;
      this.callbacks.onRoomCreated?.(code);
    });

    peer.on('connection', (connection) => {
      if (this.destroyed) return;
      // Accept only first guest
      if (this.conn && this.conn.open) {
        connection.close();
        return;
      }
      this.setupConnection(connection);
    });

    peer.on('error', (err) => {
      if (this.destroyed) return;
      if (err.type === 'unavailable-id' && attempt < 5) {
        peer.destroy();
        this.createRoom(attempt + 1);
        return;
      }
      this.callbacks.onError(this.translateError(err.type));
    });
  }

  public joinRoom(roomCode: string): void {
    if (this.destroyed) return;
    const sanitized = roomCode.replace(/\D/g, '').slice(0, 4);
    if (sanitized.length !== 4) {
      this.callbacks.onError('4자리 숫자 방 코드를 입력해 주세요.');
      return;
    }

    const peer = new Peer({
      debug: 0,
    });
    this.peer = peer;

    const targetId = `${ROOM_PREFIX}${sanitized}`;
    let connected = false;

    const timeout = window.setTimeout(() => {
      if (!connected && !this.destroyed) {
        this.callbacks.onError(
          '방에 연결할 수 없습니다. 방 코드를 다시 확인하거나 호스트가 대기 중인지 확인해 주세요.',
        );
        this.destroy();
      }
    }, 10000);

    peer.on('open', () => {
      if (this.destroyed) return;
      const conn = peer.connect(targetId, { reliable: true });
      this.setupConnection(conn, () => {
        connected = true;
        window.clearTimeout(timeout);
      });
    });

    peer.on('error', (err) => {
      window.clearTimeout(timeout);
      if (this.destroyed) return;
      this.callbacks.onError(this.translateError(err.type));
    });
  }

  private setupConnection(conn: DataConnection, onOpenHook?: () => void): void {
    this.conn = conn;

    conn.on('open', () => {
      if (this.destroyed) return;
      onOpenHook?.();
      this.flushOutbox();
      this.callbacks.onConnected();
    });

    conn.on('data', (data) => {
      if (this.destroyed) return;
      if (data && typeof data === 'object' && 'type' in data) {
        this.callbacks.onMessage(data as NetMessage);
      }
    });

    conn.on('close', () => {
      if (this.destroyed) return;
      this.callbacks.onDisconnected();
    });

    conn.on('error', () => {
      if (this.destroyed) return;
      this.callbacks.onError('P2P 연결 중 오류가 발생했습니다.');
    });
  }

  private flushOutbox(): void {
    if (!this.conn || !this.conn.open || this.pendingOutbox.length === 0) return;
    const queued = [...this.pendingOutbox];
    this.pendingOutbox = [];
    for (const msg of queued) {
      this.conn.send(msg);
    }
  }

  public ensureAlive(): void {
    if (this.destroyed) return;
    if (this.peer && this.peer.disconnected && !this.peer.destroyed) {
      try {
        this.peer.reconnect();
      } catch {
        // ignore
      }
    }
  }

  public isConnected(): boolean {
    return Boolean(this.conn && this.conn.open);
  }

  public send(msg: NetMessage): void {
    if (this.destroyed) return;
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    } else {
      // Queue critical messages briefly until DataConnection opens or resumes
      this.pendingOutbox.push(msg);
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.pendingOutbox = [];
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.conn = null;
    this.peer = null;
  }

  private translateError(type: string): string {
    switch (type) {
      case 'peer-unavailable':
        return '해당 4자리 방을 찾을 수 없습니다. 코드를 확인해 주세요.';
      case 'network':
      case 'server-error':
        return 'PeerJS 시그널링 서버에 연결하지 못했습니다. 네트워크를 확인해 주세요.';
      case 'browser-incompatible':
        return '이 브라우저는 WebRTC를 지원하지 않습니다.';
      default:
        return `연결 오류 (${type}). 다시 시도해 주세요.`;
    }
  }
}
