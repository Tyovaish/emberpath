'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { GameRoom, makeRoomCode } = require('./src/gameRoom');
const { CLASSES, ELEMENTS, RARITIES, REACTIONS, WEAPON_PROFILES, SKILL_TREE } = require('./src/data');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const rooms = new Map();
const httpSessions = new Map(); // sid -> { id, room, playerId, queue, waiter, lastSeen, wsLike }

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function getOrCreateRoom(code) {
  let clean = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  if (!clean || !rooms.has(clean)) {
    do {
      clean = makeRoomCode();
    } while (rooms.has(clean));
    const room = new GameRoom(clean, (emptyCode) => rooms.delete(emptyCode));
    rooms.set(clean, room);
    return room;
  }
  return rooms.get(clean);
}

function attachClientMessageHandler(conn, msg) {
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'create_room') {
    if (conn.room && conn.playerId) conn.room.removeHuman(conn.playerId);
    conn.room = getOrCreateRoom(null);
    conn.playerId = conn.room.addHuman(conn.wsLike, msg.name, msg.classId);
    conn.room.syncCompanions(typeof msg.companions === 'number' ? msg.companions : 2);
    conn.room.broadcast();
    return;
  }

  if (msg.type === 'join_room') {
    const code = (msg.code || '').toUpperCase().trim();
    if (!rooms.has(code)) {
      conn.wsLike.send(JSON.stringify({ type: 'error', text: `Room "${code}" not found.` }));
      return;
    }
    const target = rooms.get(code);
    if (target.humanPlayers().length >= 3) {
      conn.wsLike.send(JSON.stringify({ type: 'error', text: 'Room is full (3/3 players).' }));
      return;
    }
    if (conn.room && conn.playerId) conn.room.removeHuman(conn.playerId);
    conn.room = target;
    if (conn.room.players.size >= 3 && conn.room.botPlayers().length > 0) {
      conn.room.syncCompanions(conn.room.botPlayers().length - 1);
    }
    conn.playerId = conn.room.addHuman(conn.wsLike, msg.name, msg.classId);
    return;
  }

  if (conn.room && conn.playerId) {
    conn.room.handleMessage(conn.playerId, msg);
  }
}

function flushSession(session) {
  if (!session.waiter) return;
  const res = session.waiter;
  session.waiter = null;
  clearTimeout(session.waitTimer);
  const out = session.queue.splice(0, session.queue.length);
  // Coalesce multiple queued `state` snapshots so long-poll stays ultra snappy while preserving events
  const merged = [];
  let latestState = null;
  let mergedEvents = [];
  for (const raw of out) {
    try {
      const obj = JSON.parse(raw);
      if (obj.type === 'state') {
        if (Array.isArray(obj.events) && obj.events.length) {
          mergedEvents.push(...obj.events);
        }
        latestState = obj;
      } else {
        merged.push(obj);
      }
    } catch {
      // skip malformed
    }
  }
  if (latestState) {
    latestState.events = mergedEvents;
    merged.push(latestState);
  }
  if (!res.writableEnded) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ messages: merged }));
  }
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 65536) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

// Cleanup stale HTTP sessions every 20s
setInterval(() => {
  const cutoff = Date.now() - 90000;
  for (const [sid, s] of httpSessions.entries()) {
    if (s.lastSeen < cutoff) {
      if (s.room && s.playerId) s.room.removeHuman(s.playerId);
      if (s.waiter && !s.waiter.writableEnded) {
        s.waiter.writeHead(200, { 'Content-Type': 'application/json' });
        s.waiter.end(JSON.stringify({ messages: [] }));
      }
      httpSessions.delete(sid);
    }
  }
}, 20000);

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const urlPath = parsed.pathname;

  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (urlPath === '/api/meta') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ classes: CLASSES, elements: ELEMENTS, rarities: RARITIES, reactions: REACTIONS, weaponProfiles: WEAPON_PROFILES, skillTree: SKILL_TREE }));
    return;
  }

  if (urlPath === '/api/rooms') {
    const list = Array.from(rooms.values()).map((r) => ({
      code: r.code,
      phase: r.phase,
      humans: r.humanPlayers().length,
      party: r.players.size,
      row: r.currentNode ? r.currentNode.row + 1 : 1,
    }));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ rooms: list }));
    return;
  }

  // HTTP Long-Poll Session Transport (works seamlessly behind proxies & in direct browsers!)
  if (urlPath === '/api/session' && req.method === 'POST') {
    const sid = 's_' + crypto.randomBytes(6).toString('hex');
    const session = {
      id: sid,
      room: null,
      playerId: null,
      queue: [],
      waiter: null,
      waitTimer: null,
      lastSeen: Date.now(),
      wsLike: {
        readyState: 1,
        send: (str) => {
          session.queue.push(str);
          if (session.queue.length > 80) session.queue.shift();
          flushSession(session);
        },
      },
    };
    httpSessions.set(sid, session);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ sid }));
    return;
  }

  if (urlPath === '/api/msg' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const session = httpSessions.get(body.sid);
    if (!session) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Session expired' }));
      return;
    }
    session.lastSeen = Date.now();
    attachClientMessageHandler(session, body.payload);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  if (urlPath === '/api/poll' && req.method === 'GET') {
    const sid = parsed.searchParams.get('sid');
    const session = httpSessions.get(sid);
    if (!session) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Session expired' }));
      return;
    }
    session.lastSeen = Date.now();
    if (session.queue.length > 0) {
      session.waiter = res;
      flushSession(session);
      return;
    }
    if (session.waiter && !session.waiter.writableEnded) {
      session.waiter.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      session.waiter.end(JSON.stringify({ messages: [] }));
      clearTimeout(session.waitTimer);
    }
    session.waiter = res;
    session.waitTimer = setTimeout(() => flushSession(session), 1500);
    req.on('close', () => {
      if (session.waiter === res) {
        session.waiter = null;
        clearTimeout(session.waitTimer);
      }
    });
    return;
  }

  let filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

// Keep native WebSocket support active too
const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  const conn = { room: null, playerId: null, wsLike: ws };
  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    attachClientMessageHandler(conn, msg);
  });
  ws.on('close', () => {
    if (conn.room && conn.playerId) conn.room.removeHuman(conn.playerId);
  });
});

server.listen(PORT, () => {
  console.log(`Emberpath server listening on http://localhost:${PORT}`);
});
