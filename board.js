const Board = (() => {
  const grid = byId('grid-four');
  const peer = byId('four-peer');
  const message = byId('four-message');
  const colors = ['Rot', 'Gelb'];
  let game;

  function members() {
    const selected = peer.value;
    const others = [...guests.values()].filter(item => item.id !== client?.id && !item.bot);
    peer.replaceChildren(...others.map(item => new Option(item.name, item.id)));
    if (others.some(item => item.id === selected)) peer.value = selected;
    byId('four-online').hidden = staticPreview || !others.length;
  }

  function sync(next) {
    if (next?.id && next.id !== game?.id) openGame('four');
    const animate = next && next.moves === (game?.moves ?? 0) + 1;
    game = next;
    byId('four-setup').hidden = !!game;
    byId('four-play').hidden = !game;
    message.textContent = '';
    if (!game) return;
    const turn = game.moves % 2;
    const won = game.winner.length > 0;
    const done = won || game.moves === 42;
    const who = won ? 1 - turn : turn;
    const label = game.names[who] + ' (' + colors[who] + ')';
    message.textContent = won ? label + ' gewinnt!' : done ? 'Unentschieden' : label + ' ist dran';
    byId('again-four').hidden = !done;
    grid.replaceChildren();
    for (let x = 0; x < 7; x++) {
      const column = document.createElement('button');
      column.setAttribute('aria-label', 'Spalte ' + (x + 1));
      column.disabled = done || !!game.cells[x] || (game.id && game.seat !== turn);
      column.onclick = () => {
        if (game.id) return send('drop', x);
        const next = { ...game, cells: game.cells.slice() };
        if (Four.drop(next, x)) sync(next);
      };
      for (let y = 0; y < 6; y++) {
        const index = y * 7 + x;
        const slot = document.createElement('i');
        const chip = document.createElement('b');
        chip.className = ['empty','red','gold'][game.cells[index]];
        if (game.winner.includes(index)) chip.classList.add('win');
        if (animate && game.last === index) {
          chip.style.setProperty('--fall', -(y + 1) * 114 + '%');
          chip.style.animationDuration = 220 + 50 * y + 'ms';
          chip.classList.add('fall');
        }
        slot.append(chip);
        column.append(slot);
      }
      grid.append(column);
    }
  }

  function send(command, column) {
    return action('four', { command, column, id: game.id, moves: game.moves });
  }
  byId('four-local').onclick = () => sync(Four.start(['Spieler 1','Spieler 2']));
  byId('four-invite').onclick = async () => {
    const sent = await action('invite', { game: 'four', target: peer.value });
    message.textContent = sent ? 'Einladung gesendet …' : status.lastElementChild.textContent;
  };
  byId('leave-four').onclick = () => game.id ? send('leave') : sync(null);
  byId('again-four').onclick = () => game.id ? send('again') : sync(Four.start(game.names));
  return { members, sync };
})();
