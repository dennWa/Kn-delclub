(() => {
  function start(names) {
    return { names, cells: Array(42).fill(0), moves: 0, winner: [] };
  }

  function drop(game, column) {
    if (!Number.isInteger(column) || column < 0 || column > 6 || game.moves >= 42 || game.cells[column] || game.winner.length) return false;
    let index = 35 + column;
    while (game.cells[index]) index -= 7;
    const chip = game.moves % 2 + 1;
    game.cells[index] = chip;
    game.last = index;
    game.moves++;
    for (const [dx, dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
      const line = [index];
      for (const direction of [-1,1]) {
        let x = column;
        let y = Math.floor(index / 7);
        while (true) {
          x += direction * dx;
          y += direction * dy;
          if (x < 0 || x >= 7 || y < 0 || y >= 6 || game.cells[y * 7 + x] !== chip) break;
          line.push(y * 7 + x);
        }
      }
      if (line.length >= 4) {
        game.winner = line;
        break;
      }
    }
    return true;
  }
  globalThis.Four = { start, drop };
})();

