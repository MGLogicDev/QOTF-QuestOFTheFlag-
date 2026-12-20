import type { IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { WebSocketServer, WebSocket } from 'ws';

interface RoomRecord {
  host: WebSocket;
  players: Map<string, WebSocket>;
}

function attachRoomWebSocket(
  httpServer: {
    on: (
      event: 'upgrade',
      listener: (req: IncomingMessage, socket: Duplex, head: Buffer) => void,
    ) => void;
  } | null,
) {
  if (!httpServer) return;

  const wss = new WebSocketServer({ noServer: true });
  const rooms = new Map<string, RoomRecord>();

  const sendJson = (ws: WebSocket, data: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  };

  httpServer.on('upgrade', (req, socket, head) => {
    if (req.url && req.url.startsWith('/ws')) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws) => {
    let hostedPin: string | null = null;
    let joinedPin: string | null = null;
    let joinedPlayerId: string | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>;
        const type = String(msg.type || '');
        const pin = String(msg.pin || '').trim();

        if (type === 'create_room' && pin) {
          hostedPin = pin;
          rooms.set(pin, { host: ws, players: new Map() });
          sendJson(ws, { type: 'room_created', pin });
          return;
        }

        if (type === 'check_room' && pin) {
          const exists = rooms.has(pin);
          sendJson(ws, { type: 'room_check_result', pin, exists });
          return;
        }

        if (type === 'join_room' && pin) {
          const room = rooms.get(pin);
          if (!room) {
            sendJson(ws, {
              type: 'room_error',
              error: 'Game PIN not found. Check the code on the Host screen.',
            });
            return;
          }
          const playerId = String(msg.playerId || '');
          joinedPin = pin;
          joinedPlayerId = playerId;
          room.players.set(playerId, ws);
          sendJson(room.host, {
            type: 'player_join',
            pin,
            playerId,
            name: msg.name,
            emoji: msg.emoji,
            preferredTeam: msg.preferredTeam,
          });
          sendJson(ws, { type: 'joined_ack', pin, playerId });
          return;
        }

        if (type === 'host_broadcast' && pin) {
          const room = rooms.get(pin);
          if (!room) return;
          for (const playerWs of room.players.values()) {
            sendJson(playerWs, {
              type: 'state_sync',
              pin,
              payload: msg.payload,
            });
          }
          return;
        }

        if (type === 'player_answer' && pin) {
          const room = rooms.get(pin);
          if (!room) return;
          sendJson(room.host, {
            type: 'player_answer',
            pin,
            playerId: msg.playerId,
            questionId: msg.questionId,
            optionIdx: msg.optionIdx,
          });
          return;
        }

        if (type === 'leave_room' && pin) {
          const room = rooms.get(pin);
          if (room && joinedPlayerId) {
            room.players.delete(joinedPlayerId);
            sendJson(room.host, {
              type: 'player_leave',
              pin,
              playerId: joinedPlayerId,
            });
          }
          joinedPin = null;
          joinedPlayerId = null;
          return;
        }

        if (type === 'close_room' && pin) {
          const room = rooms.get(pin);
          if (room) {
            for (const playerWs of room.players.values()) {
              sendJson(playerWs, { type: 'room_closed', pin });
            }
            rooms.delete(pin);
          }
          hostedPin = null;
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      if (hostedPin) {
        const room = rooms.get(hostedPin);
        if (room) {
          for (const playerWs of room.players.values()) {
            sendJson(playerWs, { type: 'room_closed', pin: hostedPin });
          }
          rooms.delete(hostedPin);
        }
      }
      if (joinedPin && joinedPlayerId) {
        const room = rooms.get(joinedPin);
        if (room) {
          room.players.delete(joinedPlayerId);
          sendJson(room.host, {
            type: 'player_leave',
            pin: joinedPin,
            playerId: joinedPlayerId,
          });
        }
      }
    });
  });
}

function wsRoomPlugin(): Plugin {
  return {
    name: 'quest-of-the-flag-ws-rooms',
    configureServer(server) {
      attachRoomWebSocket(server.httpServer);
    },
    configurePreviewServer(server) {
      attachRoomWebSocket(server.httpServer);
    },
  };
}

export default defineConfig({
  plugins: [react(), wsRoomPlugin()],
  server: {
    host: true,
  },
});
