import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import express from 'express';
import {createServer as createViteServer} from 'vite';
import {WebSocket, WebSocketServer} from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface PlayerSlot {
  ws: WebSocket;
  beyId: string;
  launcherId: string;
  ready: boolean;
}

interface Room {
  code: string;
  host: PlayerSlot;
  guest: PlayerSlot | null;
  matchFormat: string;
  createdAt: number;
}

const rooms = new Map<string, Room>();
const socketMeta = new WeakMap<WebSocket, {code: string; role: 'host' | 'guest'}>();

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let attempt = 0; attempt < 20; attempt++) {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function safeSend(ws: WebSocket | null | undefined, payload: unknown) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function cleanupSocket(ws: WebSocket) {
  const meta = socketMeta.get(ws);
  if (!meta) return;
  socketMeta.delete(ws);

  const room = rooms.get(meta.code);
  if (!room) return;

  if (meta.role === 'host') {
    safeSend(room.guest?.ws, {type: 'peer_left', reason: '호스트가 방을 나갔습니다.'});
    if (room.guest) socketMeta.delete(room.guest.ws);
    rooms.delete(meta.code);
  } else if (room.guest?.ws === ws) {
    room.guest = null;
    safeSend(room.host.ws, {type: 'peer_left', reason: '상대 플레이어 연결이 종료되었습니다.'});
  }
}

async function start() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, rooms: rooms.size});
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({server, path: '/ws'});

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, any>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      switch (msg.type) {
        case 'create_room': {
          cleanupSocket(ws);
          const code = makeRoomCode();
          const room: Room = {
            code,
            host: {
              ws,
              beyId: String(msg.beyId ?? 'bk_dragoon_storm'),
              launcherId: String(msg.launcherId ?? 'bk_bey_launcher'),
              ready: true,
            },
            guest: null,
            matchFormat: String(msg.matchFormat ?? 'FIRST_TO_4'),
            createdAt: Date.now(),
          };
          rooms.set(code, room);
          socketMeta.set(ws, {code, role: 'host'});
          safeSend(ws, {type: 'room_created', code});
          break;
        }

        case 'join_room': {
          const code = String(msg.code ?? '').trim().toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            safeSend(ws, {type: 'error', message: `방 코드(${code})를 찾을 수 없습니다.`});
            return;
          }
          if (room.guest && room.guest.ws !== ws) {
            safeSend(ws, {type: 'error', message: '이미 2명이 참가한 방입니다.'});
            return;
          }
          cleanupSocket(ws);
          room.guest = {
            ws,
            beyId: String(msg.beyId ?? 'mf_storm_pegasis'),
            launcherId: String(msg.launcherId ?? 'mf_bey_launcher'),
            ready: true,
          };
          socketMeta.set(ws, {code, role: 'guest'});
          safeSend(ws, {
            type: 'room_joined',
            code,
            matchFormat: room.matchFormat,
            peer: {
              beyId: room.host.beyId,
              launcherId: room.host.launcherId,
            },
          });
          safeSend(room.host.ws, {
            type: 'peer_joined',
            peer: {
              beyId: room.guest.beyId,
              launcherId: room.guest.launcherId,
            },
          });
          break;
        }

        case 'update_loadout': {
          const meta = socketMeta.get(ws);
          if (!meta) return;
          const room = rooms.get(meta.code);
          if (!room) return;
          if (meta.role === 'host') {
            room.host.beyId = String(msg.beyId ?? room.host.beyId);
            room.host.launcherId = String(msg.launcherId ?? room.host.launcherId);
            if (msg.matchFormat) room.matchFormat = String(msg.matchFormat);
            safeSend(room.guest?.ws, {
              type: 'peer_loadout',
              beyId: room.host.beyId,
              launcherId: room.host.launcherId,
              matchFormat: room.matchFormat,
            });
          } else if (room.guest) {
            room.guest.beyId = String(msg.beyId ?? room.guest.beyId);
            room.guest.launcherId = String(msg.launcherId ?? room.guest.launcherId);
            safeSend(room.host.ws, {
              type: 'peer_loadout',
              beyId: room.guest.beyId,
              launcherId: room.guest.launcherId,
            });
          }
          break;
        }

        case 'start_match': {
          const meta = socketMeta.get(ws);
          if (!meta || meta.role !== 'host') return;
          const room = rooms.get(meta.code);
          if (!room || !room.guest) return;
          const payload = {
            type: 'match_start',
            p1BeyId: room.host.beyId,
            p2BeyId: room.guest.beyId,
            p1LauncherId: room.host.launcherId,
            p2LauncherId: room.guest.launcherId,
            matchFormat: room.matchFormat,
          };
          safeSend(room.host.ws, payload);
          safeSend(room.guest.ws, payload);
          break;
        }

        case 'peer_launch':
        case 'peer_input':
        case 'peer_action':
        case 'net_state':
        case 'next_round':
        case 'rematch': {
          const meta = socketMeta.get(ws);
          if (!meta) return;
          const room = rooms.get(meta.code);
          if (!room) return;
          const target = meta.role === 'host' ? room.guest?.ws : room.host.ws;
          safeSend(target, msg);
          break;
        }

        case 'leave_room': {
          cleanupSocket(ws);
          break;
        }

        case 'ping': {
          safeSend(ws, {type: 'pong'});
          break;
        }
      }
    });

    ws.on('close', () => cleanupSocket(ws));
    ws.on('error', () => cleanupSocket(ws));
  });

  // Periodic stale room cleanup (older than 2 hours)
  setInterval(() => {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      if (room.createdAt < cutoff && !room.guest) {
        rooms.delete(code);
      }
    }
  }, 5 * 60 * 1000);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Beyblade Arena server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
