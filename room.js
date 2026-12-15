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
      left: Math.ceil(Math.max(37 + (274 - y) * .17, 187 - (y - 168) * 4.1)),
      right: Math.floor(Math.min(483 - (274 - y) * .17, 333 + (y - 168) * 2.75)),
    };
  }

  function canWalk(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || y < 168 || y > 274) return false;
    const { left, right } = walkBounds(y);
    return x >= left && x <= right;
  }

  function normalizeName(value) {
    if (typeof value !== 'string') return '';
    const name = value.trim().replace(/\s+/gu, ' ');
    return name.length <= 20 && !/\p{Cc}/u.test(name) ? name : '';
  }

  globalThis.KnoedelRoom = { canWalk, walkBounds, palette, normalizeName };
})();
