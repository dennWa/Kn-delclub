import { television } from './television.mjs';
import { drawingTable } from './drawing.mjs';
import { createMatch, createFour } from './match.mjs';
import { randomUUID } from 'node:crypto';
import { writeFileSync, renameSync, readFileSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import './room.js';

const { canWalk, palette, normalizeName, sofaCapacity, testKnöd, games, invitationTest, arrangeSofa } = globalThis.KnoedelRoom;

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/scene.js', ['scene.js', 'text/javascript']],
  ...['four.js', 'board.js', 'atlas.js', 'quiz.js', 'landkarte.js'].map(file => ['/' + file, [file, 'text/javascript']]),
  ['/landkarte.css', ['landkarte.css', 'text/css']],
  ['/tv.js', ['tv.js', 'text/javascript']],
  ['/tv.css', ['tv.css', 'text/css']],
  ...['bricolage','dm-sans'].map(name => ['/fonts/' + name + '.woff2', ['fonts/' + name + '.woff2','font/woff2']]),
  ['/game-effects.js', ['game-effects.js','text/javascript']],
  ['/studio.js', ['studio.js', 'text/javascript']],
  ['/games.css', ['games.css', 'text/css']],
  ...['travel.webp','painter.webp'].map(file => ['/' + file, [file,'image/webp']]),
  ['/room.js', ['room.js', 'text/javascript']],
]);

const scoresFile = new URL('./.records.json', import.meta.url);
const records = existsSync(scoresFile) ? JSON.parse(readFileSync(scoresFile, 'utf8')) : {};
function saveScores(game, names) {
  MapQuiz.record(records, game, names);
  broadcast('records', records);
  try {
    const temp = new URL('./.records.tmp', scoresFile);
    writeFileSync(temp, JSON.stringify(records));
    renameSync(temp, scoresFile);
  } catch (error) {
    console.error('Rekorde konnten nur im Speicher gesichert werden.', error);
  }
}

const tv = television(broadcast);
const painting = drawingTable(tell);
const players = new Map();
const invitations = new Map();
const history = [];
let fourWaiting = null;
const kitchen = KnoedelRoom.kitchenStation(
  guest => broadcast('player', guest),
  state => broadcast('kitchen', state),
  (guest, spot) => {
    const stood = guest.seated;
    Object.assign(guest, spot, { seated: false, sleeping: false });
    broadcast('player', guest);
    if (stood) syncSofa();
  }
);
let nextGuest = 0;
let momo = false;
let fire = true;
let treeLights = true;
let roomLight = 100;
let lastRoomLight = roomLight;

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
    clearTimeout(player.drinkTimer);
    clearTimeout(player.kissTimer);
    kitchen.cancel(player.view);
    clearFourQueue(player);
    painting.leave(player);
    player.match?.leave();
    players.delete(player.token);
    syncGamePresence();
    if (player.announced) broadcast('leave', player.view.id);
    if (player.view.seated) syncSofa();
    for (const request of invitations.values()) {
      if (request.from === player || request.to === player) finishInvitation(request, 'expired');
    }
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
    privateHistory: [],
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
  send(res, 'room', {
    players: [...(momo ? [testKnöd] : []), ...[...players.values()].filter(item => item.announced).map(item => item.view)],
    history: [...history, ...player.privateHistory].sort((a, b) => a.time - b.time).slice(-50),
    fire,
    treeLights,
    roomLight,
    records,
    kitchen: kitchen.view(),
    television: tv.view(),
    requests: [...invitations.values()].filter(request => request.to === player).map(requestView),
    gameRoom: player.gameRoom,
    match: player.match?.four ? null : player.match?.view(player),
    four: player.match?.four ? player.match.view(player) : null,
    paint: painting.view(player),
    strokes: painting.view(player) ? painting.history() : undefined,
  });
  res.on('close', () => {
    if (player.stream !== res) return;
    tv.release(player.view.id);
    player.stream = null;
    clearFourQueue(player);
    syncGamePresence();
    scheduleLeave(player);
  });
}

function syncSofa() {
  const seated = arrangeSofa([...players.values()].map(item => item.view));
  for (const guest of seated) broadcast('player', guest);
}

function activeGuest(id) {
  return [...players.values()].find(item => item.view.id === id && item.announced);
}

function publicMessage(guest, text, kissTarget) {
  const message = { senderId: guest.id, name: guest.name, text, kissTarget, time: Date.now() };
  history.push(message);
  if (history.length > 50) history.shift();
  broadcast('chat', message);
}

function tell(player, event, data) {
  if (player?.stream) send(player.stream, event, data);
}

function privateMessage(from, to, text, audience) {
  const message = { name: from.name, recipient: to.name, text, time: Date.now() };
  for (const member of audience) {
    member.privateHistory.push(message);
    if (member.privateHistory.length > 50) member.privateHistory.shift();
    tell(member, 'chat', message);
  }
}

function gameBusy(player) {
  return Boolean(player.match || painting.view(player));
}

function syncGamePresence() {
  for (const player of players.values()) {
    const busy = gameBusy(player);
    const waiting = fourWaiting === player;
    if (Boolean(player.view.busy) !== busy || Boolean(player.view.fourWaiting) !== waiting) {
      Object.assign(player.view, { busy, fourWaiting: waiting });
      broadcast('player', player.view);
    }
  }
}

function clearFourQueue(player) {
  if (fourWaiting === player) fourWaiting = null;
}

function requestView(request) {
  return { id: request.id, from: request.from.view.name, game: request.game.name };
}

function finishInvitation(request, result) {
  if (!invitations.delete(request.id)) return;
  if (result !== 'accepted') {
    tell(request.from, 'game-result', { result, name: request.to?.view.name ?? testKnöd.name });
    tell(request.to, 'game-result', { result, requestId: request.id });
    return;
  }
  if (['map','four'].includes(request.game.id)) {
    tell(request.to, 'game-result', { requestId: request.id });
    if (!request.from.stream || !request.to.stream || gameBusy(request.from) || gameBusy(request.to)) {
      tell(request.from, 'game-result', { result: 'expired', name: request.to.view.name });
      return;
    }
    clearFourQueue(request.from);
    clearFourQueue(request.to);
    if (request.game.id === 'four') return createFour([request.from, request.to], tell);
    createMatch([request.from, request.to], tell, saveScores);
    return;
  }
  const guest = request.to?.view ?? testKnöd;
  const room = {
    id: randomUUID(),
    game: request.game.name,
    test: request.game.id === invitationTest.id,
    members: [request.from.view.name, guest.name],
  };
  request.from.gameRoom = room;
  if (request.to) request.to.gameRoom = room;
  tell(request.from, 'game-room', { room });
  tell(request.to, 'game-room', { room, requestId: request.id });
}

function inviteToGame(player, action, now) {
  const guest = action.target === testKnöd.id ? testKnöd : null;
  const peer = guest ? null : activeGuest(action.target);
  const game = [invitationTest, ...games].find(item => item.id === action.game);
  if (['map','four'].includes(game?.id) && (guest || gameBusy(player) || (peer && gameBusy(peer)))) return [409, { error: 'Wähle einen freien Mitspieler.' }];
  if ((!guest && !peer?.stream) || peer === player || !game) return [400, { error: 'Diese Einladung ist gerade nicht möglich.' }];
  if ([...invitations.values()].some(request => request.from === player)) return [409, { error: 'Eine Einladung von dir ist noch offen.' }];
  const request = { id: randomUUID(), from: player, to: peer, game, expires: now + 60_000 };
  invitations.set(request.id, request);
  if (peer) tell(peer, 'game-request', requestView(request));
  else setTimeout(() => finishInvitation(request, 'accepted'), 900).unref();
  return [200, { ok: true }];
}

function perform(player, action) {
  const limits = { kitchen: 0, fourQueue: 0, four: 0, solo: 0, momo: 0, tv: 0, watch: 250, joinPaint: 250, leavePaint: 0, startPaint: 100, answerPaint: 100, nextPaint: 0, passPaint: 0, ink: 0, pointer: 30, guess: 0, startMap: 0, leaveMap: 0, move: 75, chat: 450, light: 0, tree: 250, fire: 250, sofa: 350, drink: 350, kiss: 900, sleep: 260, greet: 650, invite: 850, answer: 350 };
  const kind = action?.type;
  if (!Object.hasOwn(limits, kind)) return [400, { error: 'Unbekannte Aktion.' }];
  const now = Date.now();
  if (now - (player.times[kind] ?? 0) < limits[kind]) return [429, { error: 'Einen kleinen Moment bitte.' }];
  player.times[kind] = now;
  const view = player.view;
  if (!momo && action.target === testKnöd.id) return [409, {error:'Momo ist nicht im Raum.'}];
  if (kind.endsWith('Paint') || kind === 'ink') {
    const error = painting.act(player, action);
    if (!error && gameBusy(player)) clearFourQueue(player);
    return error ? [409, {error}] : [200, {ok:true}];
  }
  switch (kind) {
    case 'fourQueue':
      if (action.join === false) { clearFourQueue(player); break; }
      if (action.join !== true || gameBusy(player)) return [409, {error:'Beende zuerst dein laufendes Spiel.'}];
      if (fourWaiting === player) break;
      if (fourWaiting && fourWaiting.stream && !gameBusy(fourWaiting)) {
        const partner = fourWaiting;
        fourWaiting = null;
        createFour([partner, player], tell);
      } else {
        fourWaiting = player;
      }
      break;
    case 'kitchen': {
      if (['cook', 'collect'].includes(action.command)) {
        // Stop other pending movements only once the station accepts this action.
        const phase = kitchen.view().phase;
        if (!view.plate && phase === (action.command === 'cook' ? 'idle' : 'ready')) {
          clearTimeout(player.drinkTimer);
          clearTimeout(player.kissTimer);
          player.drinkTimer = null;
        }
      }
      const error = kitchen.act(view, action.command);
      if (error) return [409, { error }];
      break;
    }
    case 'solo':
      if (player.match || !Object.hasOwn(MapQuiz.sizes, action.map) || !MapQuiz.sizes[action.map].includes(action.count)) {
        return [409, {error:'Beende zuerst dein laufendes Spiel.'}];
      }
      clearFourQueue(player);
      createMatch([player], tell, saveScores, action);
      break;
    case 'momo':
      momo = action.visible === true;
      broadcast(momo ? 'player' : 'leave', momo ? testKnöd : testKnöd.id);
      break;
    case 'four':
    case 'guess':
    case 'startMap':
    case 'leaveMap':
    case 'pointer':
      player.match?.act(player, action);
      break;
    case 'move':
      if (!canWalk(action.x, action.y)) return [400, { error: 'Dort ist kein Gehweg.' }];
      kitchen.cancel(view);
      clearTimeout(player.drinkTimer);
      clearTimeout(player.kissTimer);
      player.drinkTimer = null;
      const wasSeated = view.seated;
      view.x = Math.round(action.x);
      view.y = Math.round(action.y);
      view.popcorn = view.popcorn && Boolean(tv.view().video);
      view.seated = false;
      view.sleeping = false;
      broadcast('player', view);
      if (wasSeated) syncSofa();
      break;
    case 'chat': {
      const text = typeof action.text === 'string' ? action.text.trim() : '';
      if (!text || text.length > 240) return [400, { error: 'Schreib eine Nachricht mit bis zu 240 Zeichen.' }];
      if (!action.target) {
        publicMessage(view, text);
      } else if (action.target === testKnöd.id) {
        privateMessage(view, testKnöd, text, [player]);
        privateMessage(testKnöd, view, 'Huhu! Deine private Nachricht ist angekommen. 🐰', [player]);
      } else {
        const peer = activeGuest(action.target);
        if (!peer || peer === player) return [404, { error: 'Dieser Knöd ist nicht mehr in der Lounge.' }];
        privateMessage(view, peer.view, text, [player, peer]);
      }
      break;
    }
    case 'kiss': {
      const guest = action.target === testKnöd.id ? testKnöd : activeGuest(action.target)?.view;
      if (!guest || guest === view) return [404, { error: 'Dieser Knöd ist nicht mehr in der Lounge.' }];
      kitchen.cancel(view);
      clearTimeout(player.kissTimer);
      clearTimeout(player.drinkTimer);
      player.drinkTimer = null;
      const stoodUp = view.seated;
      function approach(remaining) {
        const { x, y } = KnoedelRoom.kissSpot(view, guest);
        const duration = KnoedelRoom.walkTime(view, { x, y });
        Object.assign(view, { x, y, seated: false, sleeping: false });
        broadcast('player', view);
        player.kissTimer = setTimeout(() => {
          if (guest === testKnöd ? !momo : !activeGuest(guest.id)) return;
          if (Math.hypot(view.x - guest.x, view.y - guest.y) <= 38) {
            publicMessage(view, view.name + ' gibt ' + guest.name + ' einen Kuss.', guest.id);
          } else if (remaining > 0) approach(remaining - 1);
        }, duration);
      }
      approach(2);
      if (stoodUp) syncSofa();
      break;
    }
    case 'greet': {
      const guest = action.target === testKnöd.id ? testKnöd : activeGuest(action.target)?.view;
      if (!guest || guest === view) return [404, { error: 'Dieser Knöd ist nicht mehr in der Lounge.' }];
      publicMessage(view, 'Hi ' + guest.name + '! 👋');
      break;
    }
    case 'tv': {
      const error = tv.act(player, action);
      if (error) return [409, {error}];
      break;
    }
    case 'watch':
    case 'sofa': {
      clearTimeout(player.kissTimer);
      const seated = [...players.values()].filter(item => item.view.seated);
      if (!view.seated && seated.length >= sofaCapacity) return [409, {error:'Alle Sofaplätze sind besetzt.'}];
      kitchen.cancel(view);
      if (kind === 'watch') {
        if (!view.seated && seated.length >= sofaCapacity) return [409, {error:'Alle Sofaplätze sind besetzt.'}];
        view.popcorn = true;
        view.sleeping = false;
        if (view.seated) {
          broadcast('player', view);
          break;
        }
      }
      if (view.seated) {
        view.popcorn = view.popcorn && Boolean(tv.view().video);
        Object.assign(view, { seated: false, sleeping: false, x: 130, y: 202 });
        broadcast('player', view);
      } else {
        if (seated.length >= sofaCapacity) return [409, { error: 'Das Sofa ist gerade voll.' }];
        clearTimeout(player.drinkTimer);
        player.drinkTimer = null;
        KnoedelRoom.sit(view, seated.map(item => item.view), action.right === true);
      }
      syncSofa();
      break;
    }
    case 'drink': {
      if (![null, 'cocoa'].includes(action.drink)) return [400, { error: 'Wähle ein Getränk.' }];
      if (player.drinkTimer || (view.drink ?? null) === action.drink) break;
      kitchen.cancel(view);
      clearTimeout(player.kissTimer);
      const stoodUp = view.seated;
      player.drinkTimer = KnoedelRoom.fetchDrink(view, action.drink, next => {
        player.drinkTimer = null;
        Object.assign(view, next);
        broadcast('player', view);
      });
      if (stoodUp) syncSofa();
      break;
    }
    case 'light':
      if (action.level === undefined) roomLight = roomLight ? 0 : lastRoomLight;
      else if (Number.isInteger(action.level) && action.level >= 0 && action.level <= 100) roomLight = action.level;
      else return [400, { error: 'Wähle eine Helligkeit zwischen 0 und 100.' }];
      if (roomLight) lastRoomLight = roomLight;
      broadcast('light', roomLight);
      break;
    case 'tree':
      treeLights = !treeLights;
      broadcast('tree', treeLights);
      break;
    case 'sleep':
      if (!view.seated) return [400, { error: 'Mach es dir zuerst auf dem Sofa gemütlich.' }];
      view.sleeping = !view.sleeping;
      broadcast('player', view);
      break;
    case 'invite':
      return inviteToGame(player, action, now);
    case 'answer': {
      const request = invitations.get(action.id);
      if (!request || request.to !== player) return [404, { error: 'Diese Einladung ist nicht mehr offen.' }];
      if (request.expires <= now) {
        finishInvitation(request, 'expired');
        return [409, { error: 'Die Einladung ist abgelaufen.' }];
      }
      if (typeof action.accept !== 'boolean') return [400, { error: 'Ungültige Antwort.' }];
      finishInvitation(request, action.accept ? 'accepted' : 'declined');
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
      const result = perform(player, await body(req));
      syncGamePresence();
      json(res, ...result);
      return;
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      const asset = assets.get(route);
      if (asset) {
        const file = await readFile(new URL(asset[0], import.meta.url));
        res.writeHead(200, {
          'Content-Type': asset[1] + '; charset=utf-8',
          'Cache-Control': 'no-cache',
          'Content-Security-Policy': "default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://i.ytimg.com; frame-ancestors 'none'",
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
  for (const request of invitations.values()) {
    if (request.expires <= Date.now()) finishInvitation(request, 'expired');
  }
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

