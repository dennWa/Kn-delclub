import { randomUUID } from 'node:crypto';

export function television(broadcast) {
  let video = null;
  let recent = [];
  let queue = [];
  let suggestion = null;
  let position = 0;
  let since = 0;
  let playing = false;
  let waiting = null;
  let timeout;
  let revision = 0;

  function view() {
    const elapsed = playing && !waiting ? (Date.now() - since) / 1000 : 0;
    return { video, recent, queue, suggestion, playing, waiting, revision, position: position + elapsed };
  }

  function publish() {
    broadcast('tv', view());
  }

  function setTime(time, run) {
    clearTimeout(timeout);
    waiting = null;
    position = time;
    since = Date.now();
    playing = run;
    revision++;
    publish();
  }

  function select(item) {
    video = item;
    setTime(item?.start ?? 0, Boolean(item));
  }

  function release(id) {
    if (waiting === id) setTime(position, true);
  }

  function act(player, action) {
    const { command, code, start, time, key } = action;
    if (['suggest','play','add'].includes(command)) {
      if (typeof code !== 'string' || !/^[\w-]{11}$/.test(code) || !Number.isInteger(start) || start < 0 || start > 604800) return;
      const item = { code, start, key: randomUUID(), from: player.view.name };
      if (command === 'suggest') suggestion = item;
      else {
        if (command === 'add' && queue.length >= 12) return 'Die Warteschlange ist voll.';
        suggestion = null;
        if (command === 'play') return select(item);
        queue.push(item);
      }
      return publish();
    }
    if (command === 'remove' || command === 'pick') {
      const index = queue.findIndex(item => item.key === key);
      if (index < 0) return;
      const [item] = queue.splice(index, 1);
      if (command === 'pick') return select(item);
      return publish();
    }
    if (command === 'off') {
      suggestion = null;
      queue = [];
      return select(null);
    }
    if (!video || video.key !== key || action.revision !== revision) return;
    if (command === 'played' && recent[0]?.key !== key) {
      recent = [video, ...recent.filter(old => old.code !== video.code)].slice(0, 10);
      return publish();
    }
    if (command === 'ended' || command === 'next') return select(queue.shift() ?? null);
    if (command === 'ready') return release(player.view.id);
    if (!Number.isFinite(time) || time < 0 || time > 604800) return;
    if (command === 'buffer' && playing && !waiting) {
      waiting = player.view.id;
      position = time;
      timeout = setTimeout(() => release(player.view.id), 10000);
      publish();
    }
    if (command === 'pause') setTime(time, false);
    if (command === 'resume') setTime(time, true);
    if (command === 'seek') setTime(time, playing);
  }
  setInterval(() => {
    if (video && playing) broadcast('tv-clock', { revision, position: view().position });
  }, 3000).unref();
  return { view, act, release };
}
