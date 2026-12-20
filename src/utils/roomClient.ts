import type { RoomStateSnapshot, TeamSide } from '../types/game';

export type RoomEvent =
  | {
      type: 'player_join';
      pin: string;
      playerId: string;
      name: string;
      emoji: string;
      preferredTeam: TeamSide | 'auto';
    }
  | {
      type: 'player_answer';
      pin: string;
      playerId: string;
      questionId: string;
      optionIdx: number;
    }
  | { type: 'player_leave'; pin: string; playerId: string }
  | { type: 'state_sync'; pin: string; payload: RoomStateSnapshot }
  | { type: 'room_closed'; pin: string }
  | { type: 'room_error'; error: string }
  | { type: 'joined_ack'; pin: string; playerId: string }
  | { type: 'room_created'; pin: string };

type EventListener = (event: RoomEvent) => void;

const BC_NAME = 'quest-of-the-flag-rooms-v1';

/**
 * Production real-time multiplayer room client:
 * - Connects to the backend WebSocket server (/ws or VITE_WS_URL) with automatic reconnection.
 * - Re-registers hosted room or re-joins active player session on reconnect.
 * - Includes BroadcastChannel mirror for instant multi-tab sync in the same browser.
 */
export class RoomClient {
  private ws: WebSocket | null = null;
  private wsConnected = false;
  private bc: BroadcastChannel | null = null;
  private listeners = new Set<EventListener>();
  private hostedPin: string | null = null;
  private joinedPin: string | null = null;
  private joinedPlayerId: string | null = null;
  private joinedProfile: {
    name: string;
    emoji: string;
    preferredTeam: TeamSide | 'auto';
  } | null = null;
  private pendingMessages: Record<string, unknown>[] = [];
  private latestHostSnapshot: RoomStateSnapshot | null = null;
  private disposed = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.initBroadcastChannel();
    this.connectWebSocket();
  }

  private getWebSocketUrl(): string {
    const customUrl = import.meta.env.VITE_WS_URL;
    if (customUrl) return customUrl;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private initBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    this.bc = new BroadcastChannel(BC_NAME);
    this.bc.onmessage = (e: MessageEvent) => {
      const msg = e.data as Record<string, unknown>;
      if (!msg || typeof msg !== 'object') return;
      const type = String(msg.type || '');
      const pin = String(msg.pin || '');

      if (this.hostedPin && pin === this.hostedPin) {
        if (type === 'player_join') {
          this.emit(msg as unknown as RoomEvent);
          this.bc?.postMessage({
            type: 'joined_ack',
            pin,
            playerId: msg.playerId,
          });
          if (this.latestHostSnapshot) {
            this.bc?.postMessage({
              type: 'state_sync',
              pin,
              payload: this.latestHostSnapshot,
            });
          }
          return;
        }
        if (type === 'player_answer' || type === 'player_leave') {
          this.emit(msg as unknown as RoomEvent);
          return;
        }
      }

      if (this.joinedPin && pin === this.joinedPin) {
        if (
          type === 'state_sync' ||
          type === 'room_closed' ||
          (type === 'joined_ack' && msg.playerId === this.joinedPlayerId)
        ) {
          this.emit(msg as unknown as RoomEvent);
        }
      }
    };
  }

  private connectWebSocket(): void {
    if (typeof window === 'undefined' || this.disposed) return;

    const wsUrl = this.getWebSocketUrl();

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.wsConnected = true;
        this.reconnectAttempts = 0;

        // Re-sync room registration if we reconnected mid-session
        if (this.hostedPin) {
          ws.send(JSON.stringify({ type: 'create_room', pin: this.hostedPin }));
          if (this.latestHostSnapshot) {
            ws.send(
              JSON.stringify({
                type: 'host_broadcast',
                pin: this.hostedPin,
                payload: this.latestHostSnapshot,
              }),
            );
          }
        } else if (this.joinedPin && this.joinedPlayerId && this.joinedProfile) {
          ws.send(
            JSON.stringify({
              type: 'join_room',
              pin: this.joinedPin,
              playerId: this.joinedPlayerId,
              ...this.joinedProfile,
            }),
          );
        }

        for (const msg of this.pendingMessages) {
          ws.send(JSON.stringify(msg));
        }
        this.pendingMessages = [];
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as RoomEvent;
          this.emit(parsed);
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onclose = () => {
        this.wsConnected = false;
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        this.wsConnected = false;
      };
    } catch {
      this.wsConnected = false;
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    const delayMs = Math.min(8000, 1000 * Math.pow(2, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectWebSocket();
    }, delayMs);
  }

  private sendWs(msg: Record<string, unknown>): void {
    if (this.ws && this.wsConnected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      this.pendingMessages.push(msg);
      if (this.pendingMessages.length > 20) {
        this.pendingMessages.shift();
      }
    }
  }

  private emit(event: RoomEvent): void {
    this.listeners.forEach((fn) => fn(event));
  }

  public subscribe(fn: EventListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  public createRoom(pin: string): void {
    this.hostedPin = pin;
    this.joinedPin = null;
    this.joinedProfile = null;
    this.sendWs({ type: 'create_room', pin });
    this.emit({ type: 'room_created', pin });
  }

  public broadcastState(pin: string, payload: RoomStateSnapshot): void {
    this.latestHostSnapshot = payload;
    this.sendWs({ type: 'host_broadcast', pin, payload });
    this.bc?.postMessage({ type: 'state_sync', pin, payload });
  }

  public closeRoom(pin: string): void {
    this.sendWs({ type: 'close_room', pin });
    this.bc?.postMessage({ type: 'room_closed', pin });
    this.hostedPin = null;
    this.latestHostSnapshot = null;
  }

  public joinRoom(
    pin: string,
    playerId: string,
    name: string,
    emoji: string,
    preferredTeam: TeamSide | 'auto',
  ): void {
    this.joinedPin = pin;
    this.joinedPlayerId = playerId;
    this.joinedProfile = { name, emoji, preferredTeam };
    const msg = {
      type: 'join_room',
      pin,
      playerId,
      name,
      emoji,
      preferredTeam,
    };
    this.sendWs(msg);
    this.bc?.postMessage({
      type: 'player_join',
      pin,
      playerId,
      name,
      emoji,
      preferredTeam,
    });
  }

  public submitAnswer(
    pin: string,
    playerId: string,
    questionId: string,
    optionIdx: number,
  ): void {
    const msg = {
      type: 'player_answer',
      pin,
      playerId,
      questionId,
      optionIdx,
    };
    this.sendWs(msg);
    this.bc?.postMessage(msg);
  }

  public leaveRoom(pin: string, playerId: string): void {
    const msg = { type: 'leave_room', pin, playerId };
    this.sendWs(msg);
    this.bc?.postMessage(msg);
    this.joinedPin = null;
    this.joinedPlayerId = null;
    this.joinedProfile = null;
  }

  public dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.hostedPin) this.closeRoom(this.hostedPin);
    if (this.joinedPin && this.joinedPlayerId) {
      this.leaveRoom(this.joinedPin, this.joinedPlayerId);
    }
    this.ws?.close();
    this.bc?.close();
    this.listeners.clear();
  }
}

export function generateGamePin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}
