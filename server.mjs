import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import './room.js';

const { canWalk, palette, normalizeName } = globalThis.KnoedelRoom;

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/scene.js', ['scene.js', 'text/javascript']],
  ['/room.js', ['room.js', 'text/javascript']],
]);

const players = new Map();
const history = [];
let nextGuest = 0;
let fire = true;

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
    throw new Error('Expected JSON');
  }
  let text = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 4096) throw new Error('Request too large');
  }
  return JSON.parse(text);
}

function send(stream, event, data) {
  if (stream.writableLength > 32_768) {
    stream.destroy();
    return;
  }
  stream.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function broadcast(event, data) {
  for (const player of players.values()) {
    if (player.stream) send(player.stream, event, data);
  }
}

function scheduleLeave(player) {
  clearTimeout(player.leave);
  player.leave = setTimeout(() => {
    players.delete(player.token);
    if (player.announced) broadcast('leave', player.view.id);
  }, 12_000);
  player.leave.unref();
}

function join(res, name) {
  if (players.size >= 24) {
    json(res, 503, { error: 'Die Lounge ist gerade voll.' });
    return;
  }
  const guest = nextGuest++;
  const player = {
    token: randomUUID(),
    view: {
      id: randomUUID(),
      name: name || `Knöd ${guest + 1}`,
      color: guest % palette.length,
      x: 208 + (guest % 4) * 34,
      y: 241 + (Math.floor(guest / 4) % 3) * 11,
    },
    announced: false,
    stream: null,
    times: {},
  };
  players.set(player.token, player);
  scheduleLeave(player);
  json(res, 201, { token: player.token, id: player.view.id });
}

function connect(res, player) {
  clearTimeout(player.leave);
  const old = player.stream;
  player.stream = res;
  old?.end();
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const firstConnection = !player.announced;
  if (firstConnection) broadcast('player', player.view);
  player.announced = true;
  send(res, 'room', { players: [...players.values()].filter(item => item.announced).map(item => item.view), history, fire });
  res.on('close', () => {
    if (player.stream !== res) return;
    player.stream = null;
    scheduleLeave(player);
  });
}

function perform(player, action) {
  const limits = { move: 75, chat: 450, fire: 250 };
  const kind = action?.type;
  if (!Object.hasOwn(limits, kind)) return [400, { error: 'Unbekannte Aktion.' }];
  const now = Date.now();
  if (now - (player.times[kind] ?? 0) < limits[kind]) return [429, { error: 'Einen kleinen Moment bitte.' }];
  player.times[kind] = now;
  const view = player.view;
  switch (kind) {
    case 'move':
      if (!canWalk(action.x, action.y)) return [400, { error: 'Dort ist kein Gehweg.' }];
      view.x = Math.round(action.x);
      view.y = Math.round(action.y);
      broadcast('player', view);
      break;
    case 'chat': {
      const text = typeof action.text === 'string' ? action.text.trim() : '';
      if (!text || text.length > 240) return [400, { error: 'Schreib eine Nachricht mit bis zu 240 Zeichen.' }];
      const message = { name: view.name, text, time: now };
      history.push(message);
      if (history.length > 50) history.shift();
      broadcast('chat', message);
      break;
    }
    case 'fire':
      fire = !fire;
      broadcast('fire', fire);
      break;
  }
  return [200, { ok: true }];
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const route = url.pathname;
  try {
    if (req.method === 'POST' && route === '/join') {
      const data = await body(req);
      const name = normalizeName(data?.name);
      if (data?.name !== undefined && !name) {
        json(res, 400, { error: 'Wähle einen Namen mit bis zu 20 Zeichen.' });
        return;
      }
      join(res, name);
      return;
    }
    if (req.method === 'GET' && route === '/events') {
      const player = players.get(url.searchParams.get('token'));
      if (!player) {
        res.writeHead(204).end();
        return;
      }
      connect(res, player);
      return;
    }
    if (req.method === 'POST' && route === '/action') {
      const player = players.get(req.headers.authorization?.replace(/^Bearer /, ''));
      if (!player?.announced) {
        json(res, 401, { error: 'Verbinde dich erneut mit der Lounge.' });
        return;
      }
      json(res, ...perform(player, await body(req)));
      return;
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      const asset = assets.get(route);
      if (asset) {
        const file = await readFile(new URL(asset[0], import.meta.url));
        res.writeHead(200, {
          'Content-Type': asset[1] + '; charset=utf-8',
          'Cache-Control': 'no-cache',
          'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(req.method === 'HEAD' ? undefined : file);
        return;
      }
    }
    json(res, 404, { error: 'Seite nicht gefunden.' });
  } catch {
    if (!res.headersSent) json(res, 400, { error: 'Die Anfrage konnte nicht gelesen werden.' });
    else res.end();
  }
});

const heartbeat = setInterval(() => {
  for (const player of players.values()) {
    if (!player.stream) continue;
    if (player.stream.writableLength > 32_768) player.stream.destroy();
    else player.stream.write(': heartbeat\n\n');
  }
}, 15_000);
heartbeat.unref();

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
server.listen(port, host, () => {
  const address = server.address();
  const linkHost = host.includes(':') ? '[' + host + ']' : host;
  console.log(`Knödelclub läuft auf http://${linkHost}:${address.port}`);
});
