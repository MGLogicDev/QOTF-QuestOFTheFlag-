import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

const PORT = Number(process.env.PORT || 3000);
const MAX_PAYLOAD_BYTES = 64 * 1024; // 64 KB
const HEARTBEAT_INTERVAL_MS = 30_000;
const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
};

/** @type {Map<string, { host: WebSocket, players: Map<string, WebSocket>, lastSnapshot: unknown, updatedAt: number }>} */
const rooms = new Map();

function sendJson(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function serveStaticFile(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  let safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '') {
    safePath = '/index.html';
  }

  let filePath = path.join(DIST_DIR, safePath);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // SPA fallback: if file does not exist, serve index.html
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend build not found. Run "npm run build" first.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isImmutableAsset = safePath.startsWith('/assets/');

  setSecurityHeaders(res);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': isImmutableAsset
      ? 'public, max-age=31536000, immutable'
      : ext === '.html'
        ? 'no-cache'
        : 'public, max-age=86400',
  });

  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // CORS for API endpoints (supports split frontend/backend if needed)
  if (urlPath.startsWith('/api/')) {
    setSecurityHeaders(res);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
  }

  // Health Check Endpoint (Render / UptimeRobot)
  if (urlPath === '/api/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        status: 'ok',
        activeRooms: rooms.size,
        uptimeSeconds: Math.round(process.uptime()),
      }),
    );
    return;
  }

  // Check if a 6-digit room PIN exists
  const roomMatch = urlPath.match(/^\/api\/rooms\/(\d{6})$/);
  if (roomMatch && req.method === 'GET') {
    const pin = roomMatch[1];
    const room = rooms.get(pin);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        exists: Boolean(room),
        playerCount: room ? room.players.size : 0,
      }),
    );
    return;
  }

  serveStaticFile(req, res);
});

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_PAYLOAD_BYTES,
});

server.on('upgrade', (req, socket, head) => {
  if (req.url && req.url.startsWith('/ws')) {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', (ws) => {
  let isAlive = true;
  let hostedPin = null;
  let joinedPin = null;
  let joinedPlayerId = null;

  ws.on('pong', () => {
    isAlive = true;
  });

  // Attach liveness check reference
  ws._checkAlive = () => {
    if (!isAlive) {
      ws.terminate();
      return;
    }
    isAlive = false;
    ws.ping();
  };

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (!msg || typeof msg !== 'object') return;

      const type = String(msg.type || '');
      const pin = String(msg.pin || '').replace(/\D/g, '').slice(0, 6);

      if (type === 'create_room' && pin.length === 6) {
        hostedPin = pin;
        const existing = rooms.get(pin);
        if (existing) {
          existing.host = ws;
          existing.updatedAt = Date.now();
        } else {
          rooms.set(pin, {
            host: ws,
            players: new Map(),
            lastSnapshot: null,
            updatedAt: Date.now(),
          });
        }
        sendJson(ws, { type: 'room_created', pin });
        return;
      }

      if (type === 'join_room' && pin.length === 6) {
        const room = rooms.get(pin);
        if (!room) {
          sendJson(ws, {
            type: 'room_error',
            error: 'Game PIN not found. Double-check the 6-digit code.',
          });
          return;
        }
        const playerId = String(msg.playerId || '').slice(0, 48);
        const name = String(msg.name || 'Player').trim().slice(0, 20) || 'Player';
        const emoji = String(msg.emoji || '🦊').slice(0, 8);
        const preferredTeam =
          msg.preferredTeam === 1 || msg.preferredTeam === 2
            ? msg.preferredTeam
            : 'auto';

        if (!playerId) return;

        joinedPin = pin;
        joinedPlayerId = playerId;
        room.players.set(playerId, ws);
        room.updatedAt = Date.now();

        sendJson(room.host, {
          type: 'player_join',
          pin,
          playerId,
          name,
          emoji,
          preferredTeam,
        });
        sendJson(ws, { type: 'joined_ack', pin, playerId });

        if (room.lastSnapshot) {
          sendJson(ws, { type: 'state_sync', pin, payload: room.lastSnapshot });
        }
        return;
      }

      if (type === 'host_broadcast' && pin.length === 6) {
        const room = rooms.get(pin);
        if (!room || room.host !== ws) return;
        room.lastSnapshot = msg.payload;
        room.updatedAt = Date.now();
        for (const playerWs of room.players.values()) {
          sendJson(playerWs, {
            type: 'state_sync',
            pin,
            payload: msg.payload,
          });
        }
        return;
      }

      if (type === 'player_answer' && pin.length === 6) {
        const room = rooms.get(pin);
        if (!room) return;
        const optionIdx = Number(msg.optionIdx);
        if (!Number.isInteger(optionIdx) || optionIdx < 0 || optionIdx > 3) return;
        room.updatedAt = Date.now();
        sendJson(room.host, {
          type: 'player_answer',
          pin,
          playerId: String(msg.playerId || '').slice(0, 48),
          questionId: String(msg.questionId || '').slice(0, 64),
          optionIdx,
        });
        return;
      }

      if (type === 'leave_room' && pin.length === 6) {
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

      if (type === 'close_room' && pin.length === 6) {
        const room = rooms.get(pin);
        if (room && room.host === ws) {
          for (const playerWs of room.players.values()) {
            sendJson(playerWs, { type: 'room_closed', pin });
          }
          rooms.delete(pin);
        }
        hostedPin = null;
      }
    } catch {
      // Ignore malformed JSON packets
    }
  });

  ws.on('close', () => {
    if (hostedPin) {
      const room = rooms.get(hostedPin);
      if (room && room.host === ws) {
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

// Keep-alive WebSocket heartbeat + stale room GC
const heartbeatTimer = setInterval(() => {
  wss.clients.forEach((client) => {
    if (typeof client._checkAlive === 'function') {
      client._checkAlive();
    }
  });

  const now = Date.now();
  for (const [pin, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_IDLE_TTL_MS) {
      for (const playerWs of room.players.values()) {
        sendJson(playerWs, { type: 'room_closed', pin });
      }
      rooms.delete(pin);
    }
  }
}, HEARTBEAT_INTERVAL_MS);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Quest of the Flag server listening on port ${PORT}`);
});

function shutdown() {
  clearInterval(heartbeatTimer);
  wss.close();
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
