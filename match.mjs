import './atlas.js';
import './quiz.js';
import { randomUUID } from 'node:crypto';

export function createMatch(players, tell) {
  const id = randomUUID();
  const names = players.map(player => player.view.name);
  let game;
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
      game = MapQuiz.start(action.map, action.mode);
    } else if (game && action.type === 'guess') {
      const current = game;
      MapQuiz.guess(current, seat, action, () => { if (game === current) sync(); });
    }
    sync();
  }
  for (const player of players) {
    player.match = { act, leave, view };
    tell(player, 'match', view(player));
  }
}
