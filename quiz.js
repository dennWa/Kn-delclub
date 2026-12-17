(() => {
  function shuffle(size) {
    const order = Array.from({ length: size }, (_, i) => i);
    for (let i = size - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  const sizes = { eu: [10,20,30,40,50], de: [5,10,16] };

  function start(map, mode, count, timed) {
    const order = shuffle(atlas[map].regions.length);
    if (sizes[map].includes(count)) order.length = count;
    const boards = Array.from({ length: mode === 'duel' ? 2 : 1 }, () => ({
      index: 0, wrong: [], hits: [], misses: [], revision: 0,
    }));
    return { map, mode, boards, order, started: timed ? Date.now() : null };
  }

  function guess(game, player, action, advance) {
    const board = game.boards[game.mode === 'duel' ? player : 0];
    const target = game.order[board.index];
    if (target === undefined || action.revision !== board.revision) return;
    if (board.revealed) return;
    const id = action.region;
    if (!Number.isInteger(id) || !atlas[game.map].regions[id]) return;
    if (id === target) {
      board.hits.push(target);
      board.revealed = true;
      if (Number.isFinite(action.x) && Number.isFinite(action.y)) {
        const { width } = atlas[game.map];
        if (action.x >= 0 && action.x <= width && action.y >= 0 && action.y <= 800) {
          board.hitPoint = { x: action.x, y: action.y };
        }
      }
    } else {
      board.wrong.push(id);
      if (board.wrong.length === 3) {
        board.misses.push(target);
        board.revealed = true;
      }
    }
    board.revision++;
    if (board.revealed) {
      if (game.started && board.index === game.order.length - 1) {
        board.time = Date.now() - game.started;
      }
      setTimeout(() => {
        board.index++;
        board.wrong = [];
        board.revealed = false;
        delete board.hitPoint;
        board.revision++;
        advance();
      }, board.index === game.order.length-1 ? 1450 : 1050);
    }
  }

  function view(game, player) {
    const board = game.boards[game.mode === 'duel' ? player : 0];
    const complete = game.boards.every(item => item.index === game.order.length);
    return {
      ...board, total: game.order.length, elapsed: game.started ? board.time ?? Date.now() - game.started : null, map: game.map, mode: game.mode, target: game.order[board.index],
      scores: complete ? game.boards.map(item => item.hits.length) : null,
    };
  }
  function record(records, game, names) {
    if (!game.started) return;
    const key = [game.map, game.order.length, game.mode].join('-');
    const list = records[key] ??= [];
    for (const [i, board] of game.boards.entries()) {
      if (board.hits.length !== game.order.length) continue;
      const name = game.mode === 'team' ? names.join(' & ') : names[i];
      list.push({ name, time: board.time });
    }
    records[key] = list.sort((a,b) => a.time - b.time).slice(0,10);
  }
  globalThis.MapQuiz = { start, guess, view, sizes, record };
})();
