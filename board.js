const Board = (() => {
  const grid = byId('grid-four');
  const peer = byId('four-peer');
  const message = byId('four-message');
  const colors = ['Rot', 'Gelb'];
  let game, pending = false, invitePending = false;

  function members() {
    const selected = peer.value;
    const self = guests.get(client?.id);
    const others = [...guests.values()].filter(item => item.id !== client?.id && !item.bot && !item.busy);
    peer.replaceChildren(...others.map(item => new Option(item.name, item.id)));
    if (others.some(item => item.id === selected)) peer.value = selected;
    byId('four-online').hidden = staticPreview;
    byId('four-preview').hidden = !staticPreview;
    byId('four-selection').hidden = !others.length;
    const queue = byId('four-queue');
    queue.textContent = self?.fourWaiting ? 'Suche abbrechen' : 'Spielpartner suchen';
    queue.disabled = !online || pending || self?.busy || invitePending;
    byId('four-invite').disabled = !online || !others.length || self?.busy || pending || invitePending;
    byId('four-availability').textContent = self?.fourWaiting ? 'Du wartest auf einen zweiten Knöd …' :
      others.length ? others.length + (others.length === 1 ? ' freier Knöd in der Lobby' : ' freie Knödel in der Lobby') :
      'Aktuell ist kein freier Mitspieler da. Du kannst auf einen zweiten Knöd warten.';
  }

  function sync(next) {
    if (next?.id && next.id !== game?.id) openGame('four');
    const animate = next && next.id === game?.id && next.moves === (game?.moves ?? 0) + 1;
    const ended = !next && game?.id;
    game = next;
    invitePending = false;
    byId('four-setup').hidden = !!game;
    byId('four-play').hidden = !game;
    message.textContent = ended ? 'Online-Partie beendet.' : '';
    members();
    if (!game) return;
    const turn = game.moves % 2;
    const won = game.winner.length > 0;
    const done = won || game.moves === 42;
    const who = won ? 1 - turn : turn;
    const label = game.names[who] + ' (' + colors[who] + ')';
    message.textContent = won ? label + ' gewinnt!' : done ? 'Unentschieden' :
      game.id && game.seat === turn ? 'Du bist dran!' : label + ' ist dran';
    byId('four-color').textContent = game.id ? 'Du spielst ' + colors[game.seat] + ' · ' + game.names[0] + ' gegen ' + game.names[1] : '';
    byId('again-four').hidden = !done;
    grid.replaceChildren();
    for (let x = 0; x < 7; x++) {
      const column = document.createElement('button');
      column.setAttribute('aria-label', 'Spalte ' + (x + 1));
      column.disabled = done || !!game.cells[x] || Boolean(game.id && game.seat !== turn);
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
  function restore(next) { if (next || game?.id) sync(next ?? null); }
  function inviteResult() { invitePending = false; members(); }

  byId('four-local').onclick = async () => {
    if (guests.get(client?.id)?.fourWaiting && !await action('fourQueue', { join: false })) return;
    if (!game) sync(Four.start(['Spieler 1','Spieler 2']));
  };
  byId('four-invite').onclick = async () => {
    pending = true;
    members();
    const sent = await action('invite', { game: 'four', target: peer.value });
    pending = false;
    if (!game) {
      invitePending = sent;
      message.textContent = sent ? 'Einladung gesendet. Warte auf die Zusage …' : status.lastElementChild.textContent;
    }
    members();
  };
  byId('four-queue').onclick = async () => {
    pending = true;
    members();
    const sent = await action('fourQueue', { join: !guests.get(client?.id)?.fourWaiting });
    pending = false;
    if (!sent) message.textContent = status.lastElementChild.textContent;
    else if (!game) message.textContent = '';
    members();
  };
  byId('leave-four').onclick = () => game.id ? send('leave') : sync(null);
  byId('again-four').onclick = () => game.id ? send('again') : sync(Four.start(game.names));
  return { members, sync, restore, inviteResult };
})();
