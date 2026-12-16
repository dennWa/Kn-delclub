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
      left: Math.ceil(Math.max(28 + (297 - y) * .17, 187 - (y - 168) * 4.1)),
      right: Math.floor(Math.min(491 - (297 - y) * .17, 333 + (y - 168) * 2.75)),
    };
  }

  function canWalk(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || y < 168 || y > 297) return false;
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
  const games = [{ id: 'map', name: 'Knödelkompass' }];
  const invitationTest = { id: 'test', name: 'Einladung testen' };

  function arrangeSofa(guests) {
    const seated = guests.filter(guest => guest.seated);
    seated.forEach((guest, index) => {
      guest.x = 130 + (index - (seated.length - 1) / 2) * Math.min(37, 76 / Math.max(1, seated.length - 1));
      guest.y = 171;
      guest.seatCount = seated.length;
    });
    return seated;
  }

  globalThis.KnoedelRoom = { canWalk, walkBounds, palette, normalizeName, sofaCapacity, testKnöd, games, invitationTest, arrangeSofa };
})();
