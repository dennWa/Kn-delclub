const { canWalk, walkBounds, palette, normalizeName } = globalThis.KnoedelRoom;
const filePreview = location.protocol === 'file:';

const byId = id => document.getElementById(id);
const map = byId('map');
const scene = byId('scene');
const avatarLayer = byId('avatars');
const chatLog = byId('chat-log');
const memberList = byId('member-list');
const messageInput = byId('message');
const status = byId('status');
const fire = byId('fire');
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

function connection(available, text) {
  online = available;
  status.classList.toggle('online', online);
  status.lastElementChild.textContent = text;
  for (const control of [messageInput, emojiToggle, byId('send'), fire]) {
    control.disabled = !online || (filePreview && (control === messageInput || control === emojiToggle || control.id === 'send'));
  }
}

function showFire(lit) {
  if (fireplace === lit) return;
  fireplace = lit;
  paintLounge(scene, lit);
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
    const element = document.createElement('div');
    element.className = 'avatar';
    element.classList.toggle('you', guest.id === client.id);
    element.innerHTML = '<div class="avatar-body"><i></i><b></b></div><span class="avatar-name"></span>';
    colorKnöd(element, guest.color);
    avatar = { element, timer: null };
    avatars.set(guest.id, avatar);
    avatarLayer.append(element);
  }

  const { element } = avatar;
  if (!previous || previous.name !== guest.name) {
    element.lastElementChild.textContent = guest.name;
    updateMembers();
  }

  if (!previous || previous.x !== guest.x || previous.y !== guest.y) {
    const speed = previous && animate ? Math.min(2600, Math.max(215, Math.round(Math.hypot(previous.x - guest.x, previous.y - guest.y) * 8))) : 0;
    clearTimeout(avatar.timer);
    element.classList.toggle('walking', speed > 0);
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
    avatar.element.remove();
    avatars.delete(id);
  }
  guests.delete(id);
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
    entry.append(dot, guest.name + (guest.id === client.id ? ' (du)' : ''));
    fragment.append(entry);
  }
  memberList.replaceChildren(fragment);
}

function showMessage(message) {
  const entry = document.createElement('div');
  entry.className = 'chat-entry';
  const name = document.createElement('strong');
  name.textContent = message.name;
  const time = document.createElement('time');
  time.dateTime = new Date(message.time).toISOString();
  time.textContent = timeFormat.format(message.time);
  const text = document.createElement('p');
  text.textContent = message.text;
  const atBottom = chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight < 28;
  entry.append(name, time, text);
  chatLog.append(entry);
  if (chatLog.childElementCount > 51) chatLog.children[1].remove();
  if (atBottom) chatLog.scrollTop = chatLog.scrollHeight;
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
      Array.from(chatLog.children).slice(1).forEach(entry => entry.remove());
      room.history.forEach(showMessage);
      showFire(room.fire);
      connection(true, 'Verbunden · Kaminlounge');
    });
    listen('player', guest => showGuest(guest, true));
    listen('leave', removeGuest);
    listen('chat', showMessage);
    listen('fire', showFire);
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
  if (filePreview) {
    const guest = guests.get(client.id);
    if (type === 'fire') showFire(!fireplace);
    if (type === 'move') showGuest({ ...guest, x: data.x, y: data.y }, true);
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
  const y = Math.min(274, Math.max(168, guest.y + dy));
  const { left, right } = walkBounds(y);
  walk(Math.min(right, Math.max(left, guest.x + dx)), y);
});

fire.addEventListener('click', () => void action('fire'));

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
  if (await action('chat', { text: original }) && messageInput.value === original) messageInput.value = '';
  byId('send').disabled = !online;
  messageInput.focus();
});

function selectTab(chosen) {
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

byId('play-modes').addEventListener('change', event => {
  byId('friends-mode').hidden = event.target.value !== 'friends';
});

function invite() {
  byId('copy-status').textContent = '';
  inviteLink.value = filePreview ? 'http://127.0.0.1:3000/' : new URL('./', location.href).href;
  if (filePreview) byId('invite-help').textContent = 'Starte den lokalen Server für Chat und Einladungen.';
  inviteDialog.showModal();
  inviteLink.select();
}

for (const id of ['invite', 'games-invite']) byId(id).addEventListener('click', invite);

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
if (filePreview) {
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
  if (filePreview) {
    client = { id: 'preview' };
    showGuest({ id: client.id, name, color: 0, x: 247, y: 241 }, false);
    messageInput.placeholder = 'Live-Chat braucht den Server';
    connection(true, 'Dateivorschau');
  } else {
    void start();
  }
  byId('lounge-tab').focus({ preventScroll: true });
});
