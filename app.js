const { canWalk, walkBounds, palette, normalizeName, testKnöd, games, invitationTest } = globalThis.KnoedelRoom;
const staticPreview = location.protocol === 'file:' || location.hostname.endsWith('.github.io');

const byId = id => document.getElementById(id);
const map = byId('map');
const scene = byId('scene');
const avatarLayer = byId('avatars');
const chatLog = byId('chat-log');
const memberList = byId('member-list');
const messageInput = byId('message');
const status = byId('status');
const fire = byId('fire');
const sofa = byId('sofa');
const coffeeTable = byId('coffee-table');
const knodMenu = byId('knod-menu');
const gameInviteDialog = byId('game-invite-dialog');
const gameRoomDialog = byId('game-room-dialog');
const gameNotices = byId('game-notices');
const destination = byId('destination');
const inviteDialog = byId('invite-dialog');
const inviteLink = byId('invite-link');
const tabs = [...document.querySelectorAll('[role=tab]')];
const emojiToggle = byId('emoji-toggle');
const emojiPicker = byId('emoji-picker');
const timeFormat = new Intl.DateTimeFormat('de', { hour: '2-digit', minute: '2-digit' });
const guests = new Map();
const avatars = new Map();
let client;
let chosenName;
let online = false;
let reconnect;
let markerTimer;
let lastMove = -Infinity;
let fireplace;
let treeLights = true;
let drinkTimer;
let movieActive = false;
const tree = byId('tree');
const roomLightSwitch = byId('room-light');
let roomLight = 100;
let lastRoomLight = roomLight;
let lightHold;
const stove = byId('stove');
const servingCounter = byId('serving-counter');
let kitchenState = { phase: 'idle' };

function syncKitchen(state) {
  kitchenState = state ?? { phase: 'idle' };
  const labels = {
    idle: 'Kochecke · Knödel kochen',
    approaching: 'Der Koch kommt …',
    cooking: 'Knödel werden gekocht …',
    ready: 'Fertig! Teller nehmen',
    collecting: 'Teller wird abgeholt …',
  };
  byId('kitchen-status').textContent = labels[kitchenState.phase];
  byId('kitchen-steam').hidden = kitchenState.phase !== 'cooking';
  updateKitchenControls();
  drawRoom();
}

function updateKitchenControls() {
  const hasPlate = guests.get(client?.id)?.plate;
  stove.disabled = !online || hasPlate || kitchenState.phase !== 'idle';
  servingCounter.disabled = !online || hasPlate || kitchenState.phase !== 'ready';
  if (hasPlate) byId('kitchen-status').textContent = 'Teller dabei · Knöd anklicken zum Abstellen';
  else byId('kitchen-status').textContent = ({
    idle: 'Kochecke · Knödel kochen', approaching: 'Der Koch kommt …',
    cooking: 'Knödel werden gekocht …', ready: 'Fertig! Teller nehmen',
    collecting: 'Teller wird abgeholt …'
  })[kitchenState.phase];
}

const previewKitchen = KnoedelRoom.kitchenStation(
  guest => showGuest({ ...guests.get(guest.id), cooking: guest.cooking, plate: guest.plate }, false),
  syncKitchen,
  (guest, spot) => {
    const next = { ...guest, ...spot, seated: false, sleeping: false };
    showGuest(next, true);
    Object.assign(guest, next);
  }
);

function drawRoom() {
  paintLounge(scene, fireplace, treeLights, lightHold?.level ?? roomLight, kitchenState.phase);
}

function showRoomLight(level) {
  roomLight = level;
  if (level) lastRoomLight = level;
  roomLightSwitch.setAttribute('aria-pressed', level > 0);
  roomLightSwitch.title = 'Raumlicht · ' + level + ' %';
  drawRoom();
}

// Use the same 640 × 352 room coordinates for the outline and pointer target.
function outlineObject(button, bounds, contour) {
  const [x,y,width,height] = bounds;
  Object.assign(button.style, {
    left: x / scene.width * 100 + '%', top: y / scene.height * 100 + '%',
    width: width / scene.width * 100 + '%', height: height / scene.height * 100 + '%',
  });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox',bounds.join(' '));
  svg.setAttribute('aria-hidden','true');
  const shape = document.createElementNS(svg.namespaceURI, 'path');
  shape.setAttribute('d',contour);
  svg.append(shape);
  button.append(svg);
}
outlineObject(sofa, [74,132,105,55],
  'M74 172V156L78 153H79V140L85 132H164L171 137L173 153H175L179 157V173H169V180H168V187H161V180H89V183H82V180H81V172Z');
outlineObject(coffeeTable, [380,159,62,33],
  'M380 170Q380 163 399 161V159H408V160C426 160 442 164 442 170V174Q442 179 427 183V192H423V183Q411 185 398 183V192H394V182Q380 179 380 174Z');
outlineObject(fire, [234,101,52,42],
  'M234 143V113L241 104L248 101H272L279 104L286 113V143Z');

outlineObject(stove, [501,129,46,59],
  'M501 151L507 139H509V133L511 129H536V139H541L547 151V188H501Z');
outlineObject(servingCounter, [547,151,35,37],
  'M547 151H582V188H547Z');

function showTree(lit) {
  treeLights = lit;
  tree.setAttribute('aria-pressed', lit);
  drawRoom();
}
let menuGuest;
let whisperTo;
let gamePartner;
let currentGameRoom;
const requestCards = new Map();

function connection(available, text) {
  online = available;
  status.classList.toggle('online', online);
  status.lastElementChild.textContent = text;
  updateKitchenControls();
  Board.members();
  for (const control of [messageInput, emojiToggle, byId('send'), fire, sofa, coffeeTable, tree, roomLightSwitch]) {
    control.disabled = !online || (staticPreview && (control === messageInput || control === emojiToggle || control.id === 'send'));
  }
}

function showFire(lit) {
  if (fireplace === lit) return;
  fireplace = lit;
  drawRoom();
  fire.setAttribute('aria-pressed', lit);
}

function colorKnöd(element, color) {
  const [fur, shade] = palette[color] ?? palette[0];
  element.style.setProperty('--fur', fur);
  element.style.setProperty('--shade', shade);
}

function showGuest(guest, animate) {
  const previous = guests.get(guest.id);
  if (guest.id === client.id) chosenName = guest.name;
  guests.set(guest.id, guest);
  let avatar = avatars.get(guest.id);
  if (!avatar) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'avatar';
    element.classList.toggle('you', guest.id === client.id);
    element.innerHTML = '<span class="avatar-body"><i></i><b></b><span class="kiss-print" aria-hidden="true"></span><span class="snack" aria-hidden="true"></span><span class="food-plate" aria-hidden="true"><em></em><em></em><em></em></span><span class="cooking-arm" aria-hidden="true"></span><span class="mug"><span class="steam"></span><span class="steam"></span></span><span class="sleep-mark">Z z</span></span><span class="avatar-name"></span>';
    element.addEventListener('click', () => openKnodMenu(guest.id, element));
    colorKnöd(element, guest.color);
    avatar = { element, timer: null };
    avatars.set(guest.id, avatar);
    avatarLayer.append(element);
  }

  const { element } = avatar;
  element.classList.toggle('seated', Boolean(guest.seated));
  element.classList.toggle('sleeping', Boolean(guest.sleeping));
  element.classList.toggle('popcorn', movieActive && Boolean(guest.popcorn));
  element.classList.toggle('has-drink', Boolean(guest.drink));
  element.classList.toggle('has-plate', Boolean(guest.plate));
  element.classList.toggle('cooking', Boolean(guest.cooking));
  element.classList.toggle('cocoa', guest.drink === 'cocoa');
  element.classList.toggle('crowded', guest.seated && guest.seatCount >= 4);
  const seatScale = guest.seated && guest.seatCount >= 4 ? .79 : 1;
  element.style.setProperty('--seat-width', 4.65 * seatScale + 'cqw');
  element.style.setProperty('--seat-height', 3.65 * seatScale + 'cqw');
  element.setAttribute('aria-label', guest.name + (guest.id === client.id ? ' (dein Knöd)' : guest.bot ? ' (Testknöd)' : ''));
  element.title = guest.name;
  if (guest.id === client.id) {
    updateKitchenControls();
    sofa.setAttribute('aria-pressed', Boolean(guest.seated));
    sofa.firstElementChild.textContent = guest.seated ? 'Aufstehen' : 'Hinsetzen';
    const label = guest.drink ? 'Tasse abstellen' : 'Kakao holen';
    coffeeTable.firstElementChild.textContent = label;
    coffeeTable.setAttribute('aria-label', label);
  }
  if (!previous || previous.name !== guest.name) {
    element.lastElementChild.textContent = guest.name;
    updateMembers();
  } else if (previous.busy !== guest.busy || previous.fourWaiting !== guest.fourWaiting) {
    updateMembers();
  }

  if (!previous || previous.x !== guest.x || previous.y !== guest.y) {
    let speed = 0;
    if (previous && animate && map.clientWidth) {
      // Start each new leg at the current interpolated position.
      const current = {
        x: element.offsetLeft * scene.width / map.clientWidth,
        y: element.offsetTop * scene.height / map.clientHeight,
      };
      element.style.transition = 'none';
      element.style.left = current.x / scene.width * 100 + '%';
      element.style.top = current.y / scene.height * 100 + '%';
      void element.offsetWidth;
      element.style.transition = '';
      speed = KnoedelRoom.walkTime(current, guest);
    }
    clearTimeout(avatar.timer);
    element.classList.toggle('walking', speed > 0 && !guest.sleeping);
    if (speed) avatar.timer = setTimeout(() => element.classList.remove('walking'), speed);
    element.style.setProperty('--walk-time', speed + 'ms');
    element.style.left = guest.x / scene.width * 100 + '%';
    element.style.top = guest.y / scene.height * 100 + '%';
  }
}

function removeGuest(id) {
  const avatar = avatars.get(id);
  if (avatar) {
    clearTimeout(avatar.timer);
    clearTimeout(avatar.bubbleTimer);
    clearTimeout(avatar.kissTimer);
    avatar.element.remove();
    avatars.delete(id);
  }
  guests.delete(id);
  if (whisperTo === id) setWhisper();
  if (menuGuest === id && knodMenu.matches(':popover-open')) knodMenu.hidePopover();
  updateMembers();
}

function updateMembers() {
  byId('presence-count').textContent = guests.size === 1 ? '1 Knöd' : guests.size + ' Knödel';
  const fragment = document.createDocumentFragment();
  for (const guest of guests.values()) {
    const entry = document.createElement('li');
    const dot = document.createElement('i');
    dot.setAttribute('aria-hidden', 'true');
    colorKnöd(dot, guest.color);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = guest.name + (guest.id === client.id ? ' (du)' : guest.bot ? ' · Testknöd' : '');
    button.addEventListener('click', () => openKnodMenu(guest.id, button));
    entry.append(dot, button);
    fragment.append(entry);
  }
  byId('toggle-momo').textContent = guests.has(testKnöd.id) ? 'Momo entfernen' : 'Momo hinzufügen';
  memberList.replaceChildren(fragment);
  Landkarte.members();
  Board.members();
}

function showMessage(message) {
  const entry = document.createElement('div');
  entry.className = 'chat-entry';
  entry.classList.toggle('chat-action', Boolean(message.kissTarget));
  entry.classList.toggle('private', Boolean(message.recipient));
  const name = document.createElement('strong');
  name.textContent = message.recipient ? 'Privat · ' + message.name + ' → ' + message.recipient : message.name;
  const time = document.createElement('time');
  time.dateTime = new Date(message.time).toISOString();
  time.textContent = timeFormat.format(message.time);
  const text = document.createElement('p');
  text.textContent = message.text;
  const atBottom = chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight < 28;
  if (!message.kissTarget) entry.append(name);
  entry.append(time, text);
  chatLog.append(entry);
  const messages = chatLog.querySelectorAll('.chat-entry');
  if (messages.length > 50) messages[0].remove();
  if (atBottom) chatLog.scrollTop = chatLog.scrollHeight;
}

function showLiveMessage(message) {
  showMessage(message);
  const receiver = avatars.get(message.kissTarget);
  if (receiver) {
    const print = receiver.element.querySelector('.kiss-print');
    print.classList.remove('stamped');
    void print.offsetWidth;
    print.classList.add('stamped');
    clearTimeout(receiver.kissTimer);
    receiver.kissTimer = setTimeout(() => print.classList.remove('stamped'), 5000);
  }
  const avatar = avatars.get(message.senderId);
  if (!avatar || message.recipient) return;
  const { element } = avatar;
  if (!avatar.bubble) {
    avatar.bubble = document.createElement('span');
    avatar.bubble.className = 'speech';
    avatar.bubble.setAttribute('aria-hidden', 'true');
    element.prepend(avatar.bubble);
  }
  avatar.bubble.classList.toggle('chat-action', Boolean(message.kissTarget));
  avatar.bubble.textContent = message.text;
  avatar.bubble.hidden = false;
  clearTimeout(avatar.bubbleTimer);
  avatar.bubbleTimer = setTimeout(() => { avatar.bubble.hidden = true; }, 5000);
}

async function post(route, data, token) {
  const response = await fetch(route, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
  });
  return { response, data: await response.json() };
}

function retry() {
  clearTimeout(reconnect);
  reconnect = setTimeout(start, 1800);
}

async function start() {
  connection(false, 'Verbindung wird aufgebaut …');
  try {
    const result = await post('/join', { name: chosenName });
    if (!result.response.ok) {
      connection(false, result.data.error);
      retry();
      return;
    }
    client = result.data;
    const source = new EventSource('/events?token=' + encodeURIComponent(client.token));
    const listen = (type, handler) => source.addEventListener(type, event => handler(JSON.parse(event.data)));
    listen('room', room => {
      const current = new Set(room.players.map(guest => guest.id));
      for (const id of guests.keys()) {
        if (!current.has(id)) removeGuest(id);
      }
      room.players.forEach(guest => showGuest(guest, false));
      updateMembers();
      Landkarte.records(room.records);
      Landkarte.sync(room.match);
      Board.restore(room.four);
      syncKitchen(room.kitchen);
      Studio.restore(room.paint, room.strokes);
      chatLog.querySelectorAll('.chat-entry').forEach(entry => entry.remove());
      for (const id of requestCards.keys()) removeRequest(id);
      room.requests?.forEach(showGameRequest);
      if (room.gameRoom) {
        showGameRoom(room.gameRoom, false);
      } else {
        currentGameRoom = undefined;
        gameNotices.querySelector('.game-room-notice')?.remove();
        if (gameRoomDialog.open) gameRoomDialog.close();
      }
      room.history.forEach(showMessage);
      showFire(room.fire);
      showTree(room.treeLights);
      showRoomLight(room.roomLight ?? 100);
      Cinema.sync(room.television);
      connection(true, 'Verbunden · Kaminlounge');
    });
    listen('player', guest => showGuest(guest, true));
    listen('leave', removeGuest);
    listen('chat', showLiveMessage);
    listen('tv', Cinema.sync);
    listen('tv-clock', Cinema.clock);
    listen('fire', showFire);
    listen('tree', showTree);
    listen('light', showRoomLight);
    listen('four', Board.sync);
    listen('kitchen', syncKitchen);
    listen('records', Landkarte.records);
    listen('paint', Studio.sync);
    listen('ink', Studio.ink);
    listen('match', Landkarte.sync);
    listen('pointer', Landkarte.pointer);
    listen('game-request', showGameRequest);
    listen('game-result', result => {
      if (result.requestId) removeRequest(result.requestId);
      if (result.name) {
        Board.inviteResult();
        const message = result.name + (result.result === 'declined' ? ' hat abgelehnt.' : ' konnte die Einladung nicht annehmen.');
        status.lastElementChild.textContent = message;
        if (!byId('games').hidden) {
          byId(byId('four').hidden ? 'map-status' : 'four-message').textContent = message;
        }
      }
    });
    listen('game-room', event => {
      if (event.requestId) removeRequest(event.requestId);
      showGameRoom(event.room, true);
    });
    source.addEventListener('error', () => {
      connection(false, 'Verbindung unterbrochen …');
      if (source.readyState === EventSource.CLOSED) {
        source.close();
        retry();
      }
    });
  } catch {
    connection(false, 'Server wird gesucht …');
    retry();
  }
}

async function action(type, data) {
  if (!online) return false;
  if (staticPreview) {
    let guest = guests.get(client.id);
    if (['move','sofa','watch','drink'].includes(type)) {
      previewKitchen.cancel(guest);
      guest = guests.get(client.id);
    }
    if (type === 'kitchen') {
      if (['cook','collect'].includes(data.command) && !guest.plate && kitchenState.phase === (data.command === 'cook' ? 'idle' : 'ready')) {
        clearTimeout(drinkTimer); drinkTimer = null;
      }
      const error = previewKitchen.act(guest, data.command);
      if (error) status.lastElementChild.textContent = error;
      return !error;
    }
    if (type === 'move' || type === 'sofa' || type === 'watch') {
      clearTimeout(drinkTimer);
      drinkTimer = null;
    }
    if (type === 'momo') data.visible ? showGuest(testKnöd, false) : removeGuest(testKnöd.id);
    if (type === 'tree') showTree(!treeLights);
    if (type === 'light') showRoomLight(data?.level ?? (roomLight ? 0 : lastRoomLight));
    if (type === 'fire') showFire(!fireplace);
    if (type === 'move') showGuest({ ...guest, x: data.x, y: data.y, popcorn: false, seated: false, sleeping: false }, true);
    if (type === 'drink' && !drinkTimer) {
      drinkTimer = KnoedelRoom.fetchDrink(guest, data.drink, next => {
        drinkTimer = null;
        showGuest(next, true);
      });
    }
    if (type === 'sleep') showGuest({ ...guest, sleeping: !guest.sleeping }, false);
    if (type === 'watch') {
      const current = {...guest, popcorn:true, sleeping:false};
      if (!current.seated) KnoedelRoom.sit(current, [], false);
      showGuest(current,true);
    }
    if (type === 'sofa') {
      const current = { ...guest, popcorn:false, seated: !guest.seated, sleeping: false, x: 130, y: 202 };
      if (current.seated) KnoedelRoom.sit(current, [], data?.right);
      showGuest(current, true);
    }
    return true;
  }
  try {
    const result = await post('/action', { type, ...data }, client.token);
    if (result.response.ok) return true;
    if (type !== 'move') status.lastElementChild.textContent = result.data.error;
  } catch {
    status.lastElementChild.textContent = 'Aktion konnte nicht gesendet werden.';
  }
  return false;
}

function walk(x, y) {
  if (!online || !canWalk(x, y) || performance.now() - lastMove < 85) return;
  lastMove = performance.now();
  destination.style.left = x / scene.width * 100 + '%';
  destination.style.top = y / scene.height * 100 + '%';
  destination.hidden = false;
  clearTimeout(markerTimer);
  markerTimer = setTimeout(() => { destination.hidden = true; }, 360);
  void action('move', { x, y });
}

map.addEventListener('click', event => {
  if (event.target.closest('button')) return;
  const rect = map.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * scene.width;
  const y = (event.clientY - rect.top) / rect.height * scene.height;
  walk(x, y);
});

const arrows = { ArrowLeft: [-17, 0], ArrowRight: [17, 0], ArrowUp: [0, -13], ArrowDown: [0, 13] };
map.addEventListener('keydown', event => {
  if (event.target !== map || !online || !Object.hasOwn(arrows, event.key)) return;
  event.preventDefault();
  const guest = guests.get(client.id);
  if (!guest) return;
  const [dx, dy] = arrows[event.key];
  const y = Math.min(329, Math.max(168, guest.y + dy));
  const { left, right } = walkBounds(y);
  walk(Math.min(right, Math.max(left, guest.x + dx)), y);
});

fire.addEventListener('click', () => void action('fire'));
roomLightSwitch.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || roomLightSwitch.disabled) return;
  lightHold = { pointer: event.pointerId, direction: roomLight > 10 ? -1 : 1 };
  roomLightSwitch.setPointerCapture(event.pointerId);
  lightHold.delay = setTimeout(() => {
    lightHold.level = roomLight;
    const step = () => {
      lightHold.level = Math.max(0, Math.min(100, lightHold.level + 4 * lightHold.direction));
      if (lightHold.level === 0 || lightHold.level === 100) lightHold.direction *= -1;
      drawRoom();
    };
    step();
    lightHold.timer = setInterval(step, 85);
  }, 360);
});

let finishedHold = false;
function endLightHold(event) {
  if (event.pointerId !== lightHold?.pointer) return;
  const { level, delay, timer } = lightHold;
  clearTimeout(delay);
  clearInterval(timer);
  lightHold = undefined;
  finishedHold = level !== undefined;
  if (event.type === 'pointerup' && finishedHold) void action('light', { level });
  drawRoom();
}
roomLightSwitch.addEventListener('pointerup', endLightHold);
roomLightSwitch.addEventListener('pointercancel', endLightHold);
roomLightSwitch.addEventListener('lostpointercapture', endLightHold);
roomLightSwitch.addEventListener('click', event => {
  if (!finishedHold || event.detail === 0) void action('light');
  finishedHold = false;
});
roomLightSwitch.addEventListener('keydown', event => {
  const change = { ArrowUp: 10, ArrowRight: 10, ArrowDown: -10, ArrowLeft: -10 }[event.key];
  if (!change || event.repeat) return;
  event.preventDefault();
  void action('light', { level: Math.min(100, Math.max(0, roomLight + change)) });
});

tree.addEventListener('click', () => void action('tree'));
sofa.addEventListener('click', event => {
  const rect = sofa.getBoundingClientRect();
  void action('sofa', { right: event.clientX > rect.left + rect.width / 2 });
});
stove.onclick = () => action('kitchen', { command: 'cook' });
servingCounter.onclick = () => action('kitchen', { command: 'collect' });
coffeeTable.onclick = () => action('drink', { drink: guests.get(client.id)?.drink ? null : 'cocoa' });
byId('gear').onclick = () => openRoomMenu(byId('room-settings'), byId('gear'));
byId('toggle-momo').onclick = () => {
  byId('room-settings').hidePopover();
  action('momo', { visible: !guests.has(testKnöd.id) });
};

function openKnodMenu(id, anchor) {
  const guest = guests.get(id);
  if (!guest || !online) return;
  const own = id === client.id;
  if (own ? !guest.seated && !guest.plate : staticPreview) return;
  menuGuest = id;
  byId('knod-menu-name').textContent = guest.name + (guest.bot ? ' · Testknöd' : '');
  for (const button of knodMenu.querySelectorAll('button')) {
    const ownAction = ['sleep', 'stand', 'putAway'].includes(button.dataset.choice);
    button.hidden = ownAction !== own || (own && (button.dataset.choice === 'putAway' ? !guest.plate : !guest.seated));
    if (button.dataset.choice === 'sleep') button.textContent = guest.sleeping ? 'Aufwachen' : 'Schlafen';
  }
  openRoomMenu(knodMenu, anchor);
}

function openRoomMenu(menu, anchor) {
  if (!menu.matches(':popover-open')) menu.showPopover();
  const rect = anchor.getBoundingClientRect();
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  menu.style.left = Math.max(6, Math.min(rect.left, innerWidth - width - 6)) + 'px';
  menu.style.top = (rect.bottom + height + 10 <= innerHeight ? rect.bottom + 5 : Math.max(5, rect.top - height - 5)) + 'px';
  menu.querySelector('button:not([hidden])').focus();
}

function setWhisper(guest) {
  whisperTo = guest?.id;
  byId('whisper').hidden = !guest;
  byId('whisper').firstElementChild.textContent = guest ? 'Privat an ' + guest.name : '';
  messageInput.placeholder = guest ? 'Private Nachricht …' : 'Schreib etwas …';
}

knodMenu.addEventListener('click', event => {
  const choice = event.target.closest('button')?.dataset.choice;
  const guest = guests.get(menuGuest);
  if (!choice || !guest) return;
  knodMenu.hidePopover();
  switch (choice) {
    case 'message':
      setWhisper(guest);
      messageInput.focus();
      break;
    case 'kiss':
      void action('kiss', { target: guest.id });
      break;
    case 'greet':
      void action('greet', { target: guest.id });
      break;
    case 'invite':
      openGameInvite(guest);
      break;
    case 'sleep':
      void action('sleep');
      break;
    case 'putAway':
      void action('kitchen', { command: 'putAway' });
      break;
    case 'stand':
      void action('sofa');
      break;
  }
});
byId('leave-whisper').addEventListener('click', () => {
  setWhisper();
  messageInput.focus();
});

function openGameInvite(guest) {
  gamePartner = guest;
  byId('game-invite-title').textContent = guest.name + ' einladen';
  const options = (guest.bot ? [invitationTest] : [...games, invitationTest]).map(game => new Option(game.name, game.id));
  byId('game-choice').replaceChildren(...options);
  byId('game-invite-help').textContent = games.length ? '' : 'Sobald Spiele da sind, kannst du sie hier auswählen. Für jetzt könnt ihr die Einladung testen.';
  gameInviteDialog.showModal();
}

byId('cancel-game-invite').addEventListener('click', () => gameInviteDialog.close());
byId('game-invite-form').addEventListener('submit', async event => {
  event.preventDefault();
  const target = gamePartner;
  const submit = event.currentTarget.querySelector('button[type=submit]');
  submit.disabled = true;
  const sent = await action('invite', { target: target.id, game: byId('game-choice').value });
  submit.disabled = false;
  if (sent) {
    status.lastElementChild.textContent = 'Einladung an ' + target.name + ' gesendet.';
    gameInviteDialog.close();
  } else {
    byId('game-invite-help').textContent = status.lastElementChild.textContent;
  }
});

function removeRequest(id) {
  requestCards.get(id)?.remove();
  requestCards.delete(id);
}

function showGameRequest(request) {
  if (requestCards.has(request.id)) return;
  const card = document.createElement('div');
  card.className = 'game-notice';
  const description = document.createElement('p');
  description.textContent = request.from + ' lädt dich ein · ' + request.game;
  card.append(description);
  for (const accept of [true, false]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = accept ? 'Annehmen' : 'Ablehnen';
    button.addEventListener('click', async () => {
      if (await action('answer', { id: request.id, accept })) removeRequest(request.id);
    });
    card.append(button);
  }
  requestCards.set(request.id, card);
  gameNotices.append(card);
  if (!byId('games').hidden) selectTab(tabs[0]);
  card.scrollIntoView({ block: 'nearest' });
}

function showGameRoom(room, open) {
  if (currentGameRoom?.id !== room.id || !gameNotices.querySelector('.game-room-notice')) {
    gameNotices.querySelector('.game-room-notice')?.remove();
    const card = document.createElement('div');
    card.className = 'game-notice game-room-notice';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Spielraum öffnen';
    button.addEventListener('click', () => showGameRoom(room, true));
    card.append(button);
    gameNotices.append(card);
  }
  currentGameRoom = room;
  byId('game-room-title').textContent = room.test ? 'Test-Spielraum' : room.game;
  byId('game-room-details').textContent = room.members.join(' & ') + (room.test ? ' · Einladung angenommen. Hier könnt ihr später spielen.' : '');
  status.lastElementChild.textContent = 'Einladung angenommen.';
  if (open && !gameRoomDialog.open) gameRoomDialog.showModal();
}

function showEmojiPicker(open) {
  emojiPicker.hidden = !open;
  emojiToggle.setAttribute('aria-expanded', open);
  if (open) emojiPicker.querySelector('button').focus();
}

emojiToggle.addEventListener('click', () => showEmojiPicker(emojiPicker.hidden));

emojiPicker.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || !online) return;
  const { selectionStart, selectionEnd, maxLength, value } = messageInput;
  const emoji = button.textContent;
  if (value.length - (selectionEnd - selectionStart) + emoji.length <= maxLength) {
    messageInput.setRangeText(emoji, selectionStart, selectionEnd, 'end');
  }
  showEmojiPicker(false);
  messageInput.focus();
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || emojiPicker.hidden) return;
  showEmojiPicker(false);
  emojiToggle.focus();
});

document.addEventListener('click', event => {
  if (!emojiPicker.hidden && !event.target.closest('.emoji-control')) showEmojiPicker(false);
});

byId('chat-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!messageInput.value.trim()) return;
  const original = messageInput.value;
  byId('send').disabled = true;
  if (await action('chat', { text: original, target: whisperTo }) && messageInput.value === original) messageInput.value = '';
  byId('send').disabled = !online;
  messageInput.focus();
});

function openGame(id) {
  selectTab(byId('games-tab'));
  for (const section of ['library','compass','studio','four']) byId(section).hidden = section !== id;
  window.scrollTo(0,0);
}
for (const button of document.querySelectorAll('[data-open]')) {
  button.onclick = () => openGame(button.dataset.open);
}

function selectTab(chosen) {
  if (chosen.id === 'games-tab') {
    byId('library').hidden = false;
    byId('four').hidden = byId('studio').hidden = byId('compass').hidden = true;
  }
  for (const tab of tabs) {
    const active = tab === chosen;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
    byId(tab.getAttribute('aria-controls')).hidden = !active;
  }
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : tabs.find(item => item !== tab);
    selectTab(next);
    next.focus();
  });
}

function invite() {
  byId('copy-status').textContent = '';
  inviteLink.value = new URL('./', location.href).href;
  if (staticPreview) byId('invite-help').textContent = 'Dieser Link öffnet die Vorschau. Für gemeinsames Spielen braucht ihr die Adresse der Live-Lounge.';
  inviteDialog.showModal();
  inviteLink.select();
}

byId('games-invite').addEventListener('click', invite);

byId('copy-link').addEventListener('click', async () => {
  const feedback = byId('copy-status');
  try {
    if (!navigator.clipboard) throw new Error();
    await navigator.clipboard.writeText(inviteLink.value);
    feedback.textContent = 'Link kopiert.';
  } catch {
    inviteLink.select();
    feedback.textContent = 'Der Link ist markiert. Du kannst ihn jetzt kopieren.';
  }
});

paintLounge(byId('entry-scene'), true);
if (staticPreview) {
  byId('enter-label').textContent = 'Vorschau betreten';
  byId('entry-preview').hidden = false;
  byId('chat-preview').hidden = false;
}
const entryName = byId('entry-name');
entryName.addEventListener('input', () => entryName.setCustomValidity(''));

byId('entry-form').addEventListener('submit', event => {
  event.preventDefault();
  const name = normalizeName(entryName.value);
  if (!name) {
    entryName.setCustomValidity('Gib einen Namen mit bis zu 20 Zeichen ein.');
    entryName.reportValidity();
    return;
  }
  chosenName = name;
  byId('entry').hidden = true;
  document.querySelector('.club').hidden = false;
  showFire(true);
  if (staticPreview) {
    client = { id: 'preview' };
    showGuest({ id: client.id, name, color: 0, x: 247, y: 241 }, false);
    messageInput.placeholder = 'Live-Chat braucht den Server';
    connection(true, 'Vorschau');
  } else {
    void start();
  }
  byId('lounge-tab').focus({ preventScroll: true });
});

