import Peer, { DataConnection } from 'peerjs';
import { NetMessage } from '../types/game';

const ROOM_PREFIX = 'augrps-v1-';

export function generateRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export interface PeerCallbacks {
  onRoomCreated?: (roomCode: string) => void;
  onConnected: () => void;
  onReconnected?: () => void;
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
  private role: 'host' | 'guest' = 'host';
  private roomCode: string | null = null;
  private targetPeerId: string | null = null;
  private matchedPeerId: string | null = null;
  private hasEverConnected = false;
  private reconnecting = false;
  private reconnectLoopTimer: number | null = null;
  private reconnectAttempts = 0;

  constructor(callbacks: PeerCallbacks) {
    this.callbacks = callbacks;
  }

  private clearReconnectLoop(): void {
    if (this.reconnectLoopTimer !== null) {
      window.clearInterval(this.reconnectLoopTimer);
      this.reconnectLoopTimer = null;
    }
    this.reconnectAttempts = 0;
  }

  private attachSignalingAutoRecover(peer: Peer): void {
    peer.on('disconnected', () => {
      if (this.destroyed || this.peer !== peer || peer.destroyed) return;
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        window.setTimeout(() => {
          this.ensureAlive();
        }, 600);
      }
    });
  }

  public createRoom(attempt = 0): void {
    if (this.destroyed) return;
    this.role = 'host';
    const code = generateRoomCode();
    this.roomCode = code;
    const peerId = `${ROOM_PREFIX}${code}`;

    const peer = new Peer(peerId, {
      debug: 0,
    });
    this.peer = peer;
    this.attachSignalingAutoRecover(peer);

    peer.on('open', () => {
      if (this.destroyed) return;
      this.callbacks.onRoomCreated?.(code);
    });

    peer.on('connection', (connection) => {
      if (this.destroyed) return;
      // Allow guest to replace an old/half-open connection after mobile background sleep
      const isReconnect = this.hasEverConnected;
      this.setupConnection(connection, undefined, isReconnect);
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
    this.role = 'guest';
    const sanitized = roomCode.replace(/\D/g, '').slice(0, 4);
    if (sanitized.length !== 4) {
      this.callbacks.onError('4자리 숫자 방 코드를 입력해 주세요.');
      return;
    }
    this.roomCode = sanitized;

    const peer = new Peer({
      debug: 0,
    });
    this.peer = peer;
    this.attachSignalingAutoRecover(peer);

    const targetId = `${ROOM_PREFIX}${sanitized}`;
    this.targetPeerId = targetId;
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
      this.setupConnection(
        conn,
        () => {
          connected = true;
          window.clearTimeout(timeout);
        },
        false,
      );
    });

    peer.on('error', (err) => {
      window.clearTimeout(timeout);
      if (this.destroyed) return;
      this.callbacks.onError(this.translateError(err.type));
    });
  }

  /**
   * Opens a Peer with a unique random matchmaking ID, ready to either accept an incoming
   * connection (as host) or initiate connectToPeerId() (as guest).
   */
  public openMatchmakingPeer(
    customPeerId: string,
    onPeerOpen: (peerId: string) => void,
    onIncomingAsHost: () => void,
  ): void {
    if (this.destroyed) return;
    this.role = 'host';

    const peer = new Peer(customPeerId, { debug: 0 });
    this.peer = peer;
    this.attachSignalingAutoRecover(peer);

    peer.on('open', (id) => {
      if (this.destroyed) return;
      onPeerOpen(id);
    });

    peer.on('connection', (connection) => {
      if (this.destroyed) return;
      // Prevent a 3rd player from hijacking an already-matched Host during matchmaking races
      if (this.matchedPeerId && connection.peer !== this.matchedPeerId) {
        try {
          connection.close();
        } catch {
          // ignore
        }
        return;
      }
      const isReconnect = this.hasEverConnected && this.matchedPeerId === connection.peer;
      if (!isReconnect) {
        this.matchedPeerId = connection.peer;
        this.role = 'host';
        onIncomingAsHost();
      }
      this.setupConnection(connection, undefined, isReconnect);
    });

    peer.on('error', (err) => {
      if (this.destroyed) return;
      this.callbacks.onError(this.translateError(err.type));
    });
  }

  /**
   * Connects from an already-open matchmaking Peer to a matched opponent's peerId (Guest role).
   */
  public connectToPeerId(targetId: string): void {
    if (this.destroyed || !this.peer || this.peer.destroyed) return;
    this.role = 'guest';
    this.targetPeerId = targetId;
    const conn = this.peer.connect(targetId, { reliable: true });
    this.setupConnection(conn, undefined, false);
  }

  /**
   * Cancels an un-opened outgoing matchmaking attempt (e.g. stale ghost peer timeout)
   * while keeping the local Peer open so we can match another player or receive incoming connections.
   */
  public cancelPendingConnect(): void {
    if (this.destroyed || this.hasEverConnected) return;
    const stale = this.conn;
    this.conn = null;
    this.targetPeerId = null;
    this.role = 'host';
    if (stale) {
      try {
        stale.removeAllListeners?.();
        stale.close();
      } catch {
        // ignore
      }
    }
  }

  public retryReconnect(): void {
    if (this.destroyed) return;
    this.ensureAlive();
    if (this.role === 'guest') {
      this.reconnecting = false;
      this.reconnectGuest();
    }
  }

  private startGuestAutoReconnectLoop(): void {
    if (this.destroyed || this.role !== 'guest' || !this.hasEverConnected) return;
    if (this.reconnectLoopTimer !== null) return;
    this.reconnectAttempts = 0;
    this.reconnectLoopTimer = window.setInterval(() => {
      if (this.destroyed || this.isConnected()) {
        this.clearReconnectLoop();
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      this.reconnectAttempts += 1;
      if (this.reconnectAttempts > 12) {
        this.clearReconnectLoop();
        return;
      }
      this.reconnecting = false;
      this.reconnectGuest();
    }, 2200);
  }

  /**
   * Guest-side seamless DataConnection recovery after mobile app switching / screen lock
   */
  public reconnectGuest(): void {
    const resolvedTarget =
      this.targetPeerId ?? (this.roomCode ? `${ROOM_PREFIX}${this.roomCode}` : null);
    if (this.destroyed || this.role !== 'guest' || !resolvedTarget || this.reconnecting) return;
    if (!this.peer || this.peer.destroyed) return;

    this.reconnecting = true;
    this.ensureAlive();

    const attemptConnect = () => {
      if (this.destroyed || !this.peer || this.peer.destroyed) {
        this.reconnecting = false;
        return;
      }
      const newConn = this.peer.connect(resolvedTarget, { reliable: true });
      this.setupConnection(
        newConn,
        () => {
          this.reconnecting = false;
        },
        true,
      );
      window.setTimeout(() => {
        this.reconnecting = false;
      }, 4000);
    };

    if (this.peer.disconnected) {
      this.peer.once('open', attemptConnect);
      window.setTimeout(() => {
        if (this.reconnecting && this.peer && !this.peer.disconnected) {
          attemptConnect();
        }
      }, 1200);
    } else {
      attemptConnect();
    }
  }

  private setupConnection(
    conn: DataConnection,
    onOpenHook?: () => void,
    isReconnect = false,
  ): void {
    const prevConn = this.conn;
    this.conn = conn;

    // Close stale previous connection silently without firing onDisconnected
    if (prevConn && prevConn !== conn) {
      try {
        prevConn.removeAllListeners?.();
        prevConn.close();
      } catch {
        // ignore
      }
    }

    conn.on('open', () => {
      if (this.destroyed || this.conn !== conn) return;
      this.hasEverConnected = true;
      this.reconnecting = false;
      this.clearReconnectLoop();
      onOpenHook?.();
      this.flushOutbox();
      if (isReconnect) {
        this.callbacks.onReconnected?.();
      } else {
        this.callbacks.onConnected();
      }
    });

    conn.on('data', (data) => {
      if (this.destroyed || this.conn !== conn) return;
      if (data && typeof data === 'object' && 'type' in data) {
        const msg = data as NetMessage;
        if (msg.type === 'PING') {
          this.send({ type: 'PONG' });
          return;
        }
        this.callbacks.onMessage(msg);
      }
    });

    conn.on('close', () => {
      if (this.destroyed || this.conn !== conn) return;
      this.callbacks.onDisconnected();
      if (this.role === 'guest' && this.hasEverConnected) {
        this.reconnectGuest();
        this.startGuestAutoReconnectLoop();
      }
    });

    conn.on('error', () => {
      if (this.destroyed || this.conn !== conn) return;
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
    } else if (msg.type !== 'PING' && msg.type !== 'PONG') {
      this.pendingOutbox.push(msg);
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.clearReconnectLoop();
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
