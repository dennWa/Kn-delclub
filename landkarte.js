const Landkarte = (() => {
  const svg = byId('atlas');
  const land = byId('land');
  const remote = byId('remote');
  const pin = byId('pin');
  const opponent = byId('opponent');
  const begin = byId('begin');
  const notice = byId('map-status');
  let region = 'eu';
  let mode = 'solo';
  let count;
  let clock;
  let results = {};
  if (staticPreview) {
    try { results = JSON.parse(localStorage.getItem('compass-times')) || {}; } catch {}
  }
  const timed = byId('timed');

  function format(ms) {
    const seconds = (Math.floor(ms % 60000 / 10) / 100).toFixed(2).padStart(5, '0');
    return Math.floor(ms / 60000) + ':' + seconds;
  }

  function records(value = results) {
    results = value;
    byId('ranking').hidden = !count || !timed.checked || Boolean(board && !board.scores);
    const label = region === 'eu' ? ' Länder' : ' Bundesländer';
    byId('rank-title').textContent = 'Top 10 · ' + count + label;
    const list = results[[region, count, mode].join('-')] || [];
    byId('times').replaceChildren(...list.map(entry => {
      const row = document.createElement('li');
      const time = document.createElement('strong');
      time.textContent = format(entry.time);
      row.append(time, entry.name);
      return row;
    }));
    if (!list.length) byId('times').textContent = 'Noch keine Bestzeit';
  }
  timed.onchange = () => records();

  function amounts() {
    byId('options').hidden = !count;
    byId('amount-label').textContent = region === 'eu' ? 'Wie viele Länder?' : 'Wie viele Bundesländer?';
    byId('amounts').replaceChildren(...MapQuiz.sizes[region].map(size => {
      const button = document.createElement('button');
      button.textContent = size;
      button.setAttribute('aria-pressed', size === count);
      button.onclick = () => {
        count = size;
        amounts();
      };
      return button;
    }));
    records();
  }
  let match, solo, board, drag;
  let scale = 1;
  let lastPointer = 0;
  let pointerTimer;

  function members() {
    const previous = opponent.value;
    const peers = [...guests.values()].filter(item => item.id !== client?.id && !item.bot);
    opponent.replaceChildren(...peers.map(item => new Option(item.name, item.id)));
    if (peers.some(item => item.id === previous)) opponent.value = previous;
    if (!peers.length) opponent.add(new Option('Noch niemand in der Lounge', ''));
    begin.disabled = !match && mode !== 'solo' && !opponent.value;
  }

  function zoom(value, focus) {
    const old = svg.viewBox.baseVal;
    const width = atlas[region].width;
    const ratio = scale / value;
    const x = focus ? focus.x + (old.x - focus.x) * ratio : -35;
    const y = focus ? focus.y + (old.y - focus.y) * ratio : -35;
    scale = value;
    const w = (width + 70) / scale;
    const h = 870 / scale;
    svg.setAttribute('viewBox', [
      Math.max(-35, Math.min(width + 35 - w, x)),
      Math.max(-35, Math.min(835 - h, y)), w, h,
    ].join(' '));
  }

  function draw() {
    byId('map-label').textContent = region === 'eu' ? 'Europa' : 'Deutschland';
    const areas = atlas[region].regions;
    land.innerHTML = areas.map((area, i) =>
      '<g data-id="' + i + '"><path d="' + area.d + '"/></g>').join('');
    for (const [i, area] of areas.entries()) {
      if (!area.dot) continue;
      const group = land.querySelector('[data-id="' + i + '"]');
      group.insertAdjacentHTML('beforeend', '<circle cx="' + area.x + '" cy="' + area.y + '" r="6"/>');
      land.append(group);
    }
    zoom(1);
    pin.setAttribute('visibility', 'hidden');
    remote.setAttribute('visibility', 'hidden');
  }

  function setup() {
    clearInterval(clock);
    amounts();
    byId('setup').hidden = !!match?.seat;
    byId('round').hidden = true;
    byId('exit-map').hidden = !match;
    byId('rules').textContent = {
      solo: 'Finde jedes Ziel in bis zu drei Versuchen. Jeder Treffer bringt einen Punkt.',
      team: 'Ihr teilt drei Versuche pro Ziel und seht den Mauszeiger des anderen. Jeder Treffer zählt einen Punkt.',
      duel: 'Gleiche Ziele, eigenes Tempo. Drei Versuche pro Ziel, ein Punkt pro Treffer. Wer mehr Punkte hat, gewinnt.',
    }[mode];
    byId('partner').hidden = !!match || mode === 'solo';
    byId('exit-map').textContent = 'Spiel verlassen';
    begin.textContent = match || mode === 'solo' ? 'Spiel starten' : 'Zum Spiel einladen';
    for (const button of document.querySelectorAll('.choices button')) {
      button.hidden = (match && button.dataset.mode === 'solo') ||
        (staticPreview && button.dataset.mode && button.dataset.mode !== 'solo');
      button.setAttribute('aria-pressed', button.dataset.map === region && !!count || button.dataset.mode === mode);
    }
    members();
    land.classList.remove('active');
    draw();
  }

  for (const button of document.querySelectorAll('.choices button')) {
    button.onclick = () => {
      mode = button.dataset.mode || mode;
      if (button.dataset.map) {
        region = button.dataset.map;
        count = MapQuiz.sizes[region][0];
      }
      notice.textContent = '';
      setup();
    };
  }

  async function send(type, extra = {}) {
    const data = { ...extra, id: match?.id, revision: board?.revision };
    if (match) {
      if (!await action(type, data)) notice.textContent = 'Verbindung prüfen und erneut versuchen.';
    } else if (solo) {
      const current = solo;
      MapQuiz.guess(current, 0, data, () => {
        if (solo !== current) return;
        if (current.started && current.boards[0].index === current.order.length) {
          MapQuiz.record(results, current, [guests.get(client.id).name]);
          try { localStorage.setItem('compass-times', JSON.stringify(results)); } catch {}
        }
        render(MapQuiz.view(current, 0));
      });
      render(MapQuiz.view(current, 0));
    }
  }

  begin.onclick = async () => {
    notice.textContent = '';
    const settings = { map: region, mode, count, timed: timed.checked };
    if (match) return send('startMap', settings);
    if (mode === 'solo' && timed.checked && !staticPreview) {
      if (!await action('solo', settings)) notice.textContent = status.lastElementChild.textContent;
      return;
    }
    if (mode === 'solo') {
      solo = MapQuiz.start(region, mode, count, timed.checked);
      render(MapQuiz.view(solo, 0));
    } else {
      const sent = await action('invite', { target: opponent.value, game: 'map' });
      notice.textContent = sent ? 'Einladung gesendet. Warte auf Antwort …' : status.lastElementChild.textContent;
    }
  };

  function sync(value) {
    if (!value && !match) return;
    if (!value && board?.scores) {
      match = null;
      return;
    }
    const entering = value && value.id !== match?.id;
    match = value;
    solo = null;
    notice.textContent = '';
    if (entering) {
      openGame('compass');
      if (mode === 'solo') mode = 'team';
      count ??= MapQuiz.sizes[region][0];
      remote.querySelector('text').textContent = match.names[1 - match.seat] ?? '';
    }
    if (match?.board) {
      if (match.board.scores) remote.setAttribute('visibility', 'hidden');
      if (entering || !board || region !== match.board.map) {
        region = match.board.map;
        draw();
      }
      mode = match.board.mode;
      count = match.board.total;
      timed.checked = match.board.elapsed !== null;
      render(match.board);
    } else {
      board = null;
      setup();
      if (!match) notice.textContent = 'Spielraum geschlossen.';
      else if (match.seat) notice.textContent = match.names[0] + ' wählt Karte und Spielmodus …';
      else notice.textContent = match.names[1] + ' ist bereit.';
    }
  }

  function render(state) {
    const areas = atlas[region].regions;
    const newReveal = state.revealed && (!board?.revealed || board.index !== state.index);
    if (newReveal && !state.hits.includes(state.target)) zoom(1);
    board = state;
    clearInterval(clock);
    const elapsed = byId('elapsed');
    elapsed.textContent = '';
    if (state.elapsed !== null) {
      const start = performance.now() - state.elapsed;
      elapsed.textContent = format(state.elapsed);
      if (state.time == null) clock = setInterval(() => {
        elapsed.textContent = format(Math.floor(performance.now() - start));
      }, 50);
    }
    records();
    const done = state.index === state.total;
    const target = areas[state.target];
    const hit = state.hits.includes(state.target);
    byId('setup').hidden = true;
    byId('round').hidden = false;
    byId('exit-map').hidden = false;
    byId('exit-map').textContent = done ? 'Zur Spielauswahl' : 'Spiel verlassen';
    byId('players').textContent = match && mode !== 'solo' ? match.names.join(mode === 'team' ? ' & ' : ' gegen ') : 'Solo';
    byId('progress').max = state.total;
    byId('progress').value = state.hits.length + state.misses.length;
    byId('count').textContent = done ? 'Ergebnis' : 'Frage ' + (state.index + 1) + ' von ' + state.total;
    byId('target').textContent = done ? 'Geschafft!' : target.name;
    byId('tries').textContent = done ? '' : '●'.repeat(3 - state.wrong.length) + '○'.repeat(state.wrong.length);
    byId('points').textContent = state.hits.length + ' / ' + state.total + ' Punkte';
    const feedback = byId('feedback');
    feedback.textContent = state.wrong.length ? 'Daneben. Versuch es noch einmal.' : 'Klicke auf die gesuchte Fläche.';
    if (state.revealed) feedback.textContent = hit ? 'Richtig! +1 Punkt' : 'Aufgedeckt. Kein Punkt.';
    if (done) {
      feedback.textContent = state.misses.length ? 'Aufgedeckt: ' + state.misses.map(id => areas[id].name).join(', ') : 'Alle gefunden!';
      if (mode === 'duel') {
        const scores = state.scores;
        byId('target').textContent = 'Warte auf das Duell-Ergebnis …';
        if (scores) {
          const difference = scores[match.seat] - scores[1 - match.seat];
          byId('target').textContent = difference === 0 ? 'Unentschieden' : difference > 0 ? 'Gewonnen!' : 'Verloren';
          byId('points').textContent = match.names.map((name, i) => name + ' · ' + scores[i]).join(' / ');
        }
      }
    }
    land.classList.toggle('active', !done && !state.revealed);
    for (const group of land.children) {
      const i = Number(group.dataset.id);
      let color = '';
      if (state.hits.includes(i)) color = 'hit';
      if (state.misses.includes(i)) color = 'miss';
      if (!state.revealed && state.wrong.includes(i)) color = 'wrong';
      if (hit && i === state.target) color = 'correct';
      group.setAttribute('class', color);
    }
    pin.setAttribute('visibility', state.revealed ? 'visible' : 'hidden');
    pin.classList.toggle('success', Boolean(state.revealed && hit));
    if (state.revealed) {
      const {x,y} = state.hitPoint ?? target;
      pin.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
      if (newReveal && hit && !byId('games').hidden && !byId('compass').hidden) GameEffects.chime();
    }
  }

  byId('exit-map').onclick = () => {
    if (match && !board?.scores) return send('leaveMap');
    if (match) {
      send('leaveMap');
      match = null;
    }
    solo = board = null;
    setup();
  };

  function point(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }
  function pointer(data) {
    if (data.id !== match?.id || mode !== 'team') return;
    remote.setAttribute('transform', 'translate(' + data.x + ' ' + data.y + ')');
    remote.setAttribute('visibility', 'visible');
    clearTimeout(pointerTimer);
    pointerTimer = setTimeout(() => remote.setAttribute('visibility', 'hidden'), 2200);
  }
  svg.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { start: point(event), x: event.clientX, y: event.clientY, area: event.target.closest('[data-id]') };
    svg.setPointerCapture(event.pointerId);
  };
  svg.onpointermove = event => {
    const { x, y } = point(event);
    if (drag && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5) drag.moved = true;
    if (drag?.moved) {
      const box = svg.viewBox.baseVal;
      box.x += drag.start.x - x;
      box.y += drag.start.y - y;
      zoom(scale, {x,y});
    }
    if (match && board && mode === 'team' && performance.now() - lastPointer > 55) {
      lastPointer = performance.now();
      action('pointer', { id: match.id, x, y });
    }
  };
  svg.onpointercancel = () => { drag = null; };
  svg.onpointerup = () => {
    if (drag?.area && !drag.moved && land.classList.contains('active')) {
      send('guess', { region: Number(drag.area.dataset.id), x: drag.start.x, y: drag.start.y });
    }
    drag = null;
  };
  function magnify(step, focus) {
    zoom(Math.max(1, Math.min(8, scale * step)), focus);
  }
  svg.addEventListener('wheel', event => {
    event.preventDefault();
    magnify(event.deltaY < 0 ? 1.3 : 1 / 1.3, point(event));
  }, { passive: false });
  [...byId('zoom').children].forEach((button, i) => {
    button.onclick = () => {
      const box = svg.viewBox.baseVal;
      magnify([1.6, 1 / 1.6, 0][i], { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    };
  });
  setup();
  return { members, sync, pointer, records };
})();
