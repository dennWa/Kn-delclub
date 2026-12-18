import './atlas.js';
import './four.js';
import './quiz.js';
import { randomUUID } from 'node:crypto';

export function createMatch(players, tell, save, solo) {
  const id = randomUUID();
  const names = players.map(player => player.view.name);
  let game = solo && MapQuiz.start(solo.map, 'solo', solo.count, true);
  function view(player) {
    const seat = players.indexOf(player);
    return { id, names, seat, board: game && MapQuiz.view(game, seat) };
  }
  function sync() {
    for (const member of players) tell(member, 'match', view(member));
  }
  function leave() {
    game = null;
    for (const player of players) {
      delete player.match;
      tell(player, 'match', null);
    }
  }
  function act(player, action) {
    if (action.id !== id) return;
    const seat = players.indexOf(player);
    if (action.type === 'leaveMap') return leave();
    if (action.type === 'pointer') {
      if (game?.mode !== 'team') return;
      const { x, y } = action;
      if (Number.isFinite(x) && Number.isFinite(y)) tell(players[1-seat], 'pointer', { id, x, y });
      return;
    }
    if (action.type === 'startMap') {
      if (seat || game || !Object.hasOwn(atlas, action.map) || !['team', 'duel'].includes(action.mode)) return;
      game = MapQuiz.start(action.map, action.mode, action.count, action.timed === true);
    } else if (game && action.type === 'guess') {
      const current = game;
      MapQuiz.guess(current, seat, action, () => {
        if (game !== current) return;
        if (current.started && current.boards.every(board => board.index === current.order.length)) {
          save(current, names);
        }
        sync();
      });
    }
    sync();
  }
  for (const player of players) {
    player.match = { act, leave, view };
    tell(player, 'match', view(player));
  }
}

export function createFour(players, tell) {
  if (players.length !== 2 || players[0] === players[1]) return;
  let id = randomUUID();
  const names = players.map(player => player.view.name);
  let game = Four.start(names);
  function view(player) {
    return { ...game, id, seat: players.indexOf(player) };
  }
  function sync() {
    for (const player of players) tell(player, 'four', view(player));
  }
  function leave() {
    for (const player of players) {
      delete player.match;
      tell(player, 'four', null);
    }
  }
  function act(player, action) {
    if (action.id !== id || action.type !== 'four') return;
    if (action.command === 'leave') return leave();
    if (action.moves !== game.moves) return;
    if (action.command === 'again' && (game.winner.length || game.moves === 42)) {
      game = Four.start(names);
      id = randomUUID();
    } else if (action.command !== 'drop' || players[game.moves % 2] !== player || !Four.drop(game, action.column)) {
      return;
    }
    sync();
  }
  for (const player of players) player.match = { act, leave, view, four: true };
  sync();
}

