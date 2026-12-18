(() => {
  const palette = [
    ['#ffd0ad', '#e7aa94'],
    ['#ead1fa', '#c5a6df'],
    ['#c5e5bb', '#a7c89e'],
    ['#c6def9', '#9ebcde'],
    ['#f7bcd1', '#dd93b4'],
    ['#f3db9d', '#ddbd78'],
  ];

  function walkBounds(y) {
    return {
      left: Math.ceil(Math.max(28 + (329 - y) * .17, 187 - (y - 168) * 4.1)),
      right: Math.floor(Math.min(611 - (329 - y) * .17, y < 203 ? 333 + (y - 168) * 2.75 : 590)),
    };
  }

  function canWalk(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || y < 168 || y > 329) return false;
    const { left, right } = walkBounds(y);
    return x >= left && x <= right;
  }

  function normalizeName(value) {
    if (typeof value !== 'string') return '';
    const name = value.trim().replace(/\s+/gu, ' ');
    return name.length <= 20 && !/\p{Cc}/u.test(name) ? name : '';
  }

  const sofaCapacity = 5;
  const testKnöd = { id: 'momo', name: 'Momo', color: 2, x: 369, y: 259, bot: true };
  const games = [{ id: 'four', name: 'Vier gewinnt' }, { id: 'map', name: 'Knödelkompass' }];
  const invitationTest = { id: 'test', name: 'Einladung testen' };

  function arrangeSofa(guests) {
    const seated = guests.filter(guest => guest.seated);
    for (const guest of seated) guest.seatCount = seated.length;
    return seated;
  }

  function sit(guest, occupied, right) {
    const places = right ? [150, 102, 126, 169, 83] : [102, 150, 126, 83, 169];
    const x = places.find(place => !occupied.some(other => other.x === place));
    Object.assign(guest, { seated: true, sleeping: false, x, y: 170 });
  }

  function walkTime(from, to) {
    return Math.max(100, Math.round(Math.hypot(from.x-to.x, from.y-to.y)*8));
  }

  const tableSpot = { x: 374, y: 197 };
  function fetchDrink(guest, drink, update) {
    const duration = walkTime(guest, tableSpot);
    const walking = { ...guest, ...tableSpot, seated: false, sleeping: false };
    update(walking);
    return setTimeout(() => update({ ...walking, drink }), duration + 120);
  }

  function kissSpot(from, to) {
    const y = Math.min(329, Math.max(to.seated ? 187 : 168, to.y));
    const { left, right } = walkBounds(y);
    const side = from.x > to.x ? 1 : -1;
    const preferred = Math.round(to.x + side * 23);
    const x = preferred < left || preferred > right ? Math.round(to.x - side * 23) : preferred;
    return { x: Math.max(left, Math.min(right, x)), y };
  }

  // Shared stove controller (used by the live server and the local preview).
  const kitchenSpot = { x: 523, y: 207 };
  const servingSpot = { x: 562, y: 207 };
  const cookingTime = 5000;
  function kitchenStation(update, publish, stand) {
    let state = { phase: 'idle' }, cook, timer;
    function set(phase, guest) {
      state = { phase, guest: guest?.id, name: guest?.name };
      publish(state);
    }
    function cancel(guest) {
      if (cook?.id !== guest.id) return;
      clearTimeout(timer);
      if (guest.cooking) {
        guest.cooking = false;
        update(guest);
      }
      cook = null;
      set(state.phase === 'collecting' ? 'ready' : 'idle');
    }
    function act(guest, command) {
      if (command === 'putAway') {
        if (guest.plate) { guest.plate = false; update(guest); }
        return;
      }
      if (!['cook', 'collect'].includes(command)) return 'Unbekannte Küchenaktion.';
      if (guest.plate) return 'Stell zuerst deinen Teller ab (klicke auf deinen Knöd).';
      const collecting = command === 'collect';
      if (state.phase !== (collecting ? 'ready' : 'idle')) {
        return state.phase === 'ready' ? 'Die Knödel sind fertig! Hol dir zuerst den Teller.' :
          state.phase === 'idle' ? 'Hier steht noch kein fertiger Teller.' : 'Die Kochecke ist gerade belegt.';
      }
      cook = guest;
      const spot = collecting ? servingSpot : kitchenSpot;
      const duration = walkTime(guest, spot);
      stand(guest, spot);
      set(collecting ? 'collecting' : 'approaching', guest);
      timer = setTimeout(() => {
        if (collecting) {
          guest.plate = true;
          update(guest);
          cook = null;
          set('idle');
          return;
        }
        guest.cooking = true;
        update(guest);
        set('cooking', guest);
        timer = setTimeout(() => {
          guest.cooking = false;
          update(guest);
          cook = null;
          set('ready');
        }, cookingTime);
      }, duration);
    }
    return { act, cancel, view: () => state };
  }

  globalThis.KnoedelRoom = { kitchenStation, canWalk, walkBounds, palette, normalizeName, sofaCapacity, testKnöd, games, invitationTest, arrangeSofa, sit, walkTime, fetchDrink, kissSpot };
})();

