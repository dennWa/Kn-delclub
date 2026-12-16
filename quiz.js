(() => {
  function shuffle(size) {
    const order = Array.from({ length: size }, (_, i) => i);
    for (let i = size - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function start(map, mode) {
    const order = shuffle(atlas[map].regions.length);
    const boards = Array.from({ length: mode === 'duel' ? 2 : 1 }, () => ({
      index: 0, wrong: [], hits: [], misses: [], revision: 0,
    }));
    return { map, mode, boards, order };
  }

  function update(game, player, action) {
    const board = game.boards[game.mode === 'duel' ? player : 0];
    const target = game.order[board.index];
    if (target === undefined || action.revision !== board.revision) return;
    if (action.type === 'next' && board.revealed) {
      board.index++;
      board.wrong = [];
      board.revealed = false;
    } else if (action.type === 'guess' && !board.revealed) {
      const id = action.region;
      if (!Number.isInteger(id) || !atlas[game.map].regions[id]) return;
      if (id === target) {
        board.hits.push(target);
        board.revealed = true;
      } else {
        board.wrong.push(id);
        if (board.wrong.length === 3) {
          board.misses.push(target);
          board.revealed = true;
        }
      }
    } else return;
    board.revision++;
  }

  function view(game, player) {
    const board = game.boards[game.mode === 'duel' ? player : 0];
    const complete = game.boards.every(item => item.index === game.order.length);
    return {
      ...board, map: game.map, mode: game.mode, target: game.order[board.index],
      scores: complete ? game.boards.map(item => item.hits.length) : null,
    };
  }
  globalThis.MapQuiz = { start, update, view };
})();
