const Cinema = (() => {
  const panel = byId('cinema');
  const room = document.querySelector('.room-panel');
  const link = byId('tv-link');
  const message = byId('tv-message');
  const screen = byId('tv');
  let state = { queue: [], revision: 0 };
  let expanded = false;
  let player, ready = false, loading, loadedKey;
  let anchor = 0, ignoreUntil = 0, bufferTimer, pauseTimer;
  const volume = byId('tv-volume');
  let blocked = false;
  let loadTimeout;
  let lastCorrection = 0;
  let previousTime = 0;
  let previousTick = 0;

  function parse(value) {
    try {
      const url = new URL(value.trim());
      const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
      const [,kind,id] = url.pathname.split('/');
      let code;
      if (host === 'youtu.be') code = kind;
      if (['youtube.com','youtube-nocookie.com'].includes(host)) {
        code = kind === 'watch' ? url.searchParams.get('v') : ['embed','live','shorts'].includes(kind) ? id : '';
      }
      if (!code || !/^[\w-]{11}$/.test(code)) return null;
      const time = url.searchParams.get('t') || url.searchParams.get('start') || '';
      const parts = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?$/);
      const start = parts ? Number(parts[1]||0)*3600 + Number(parts[2]||0)*60 + Number(parts[3]||0) : 0;
      return {code,start:Math.min(start,604800)};
    } catch { return null; }
  }

  async function send(command, data = {}) {
    if (staticPreview) {
      message.textContent = 'Für den gemeinsamen Fernseher öffne die Live-Lounge.';
      return;
    }
    const ok = await action('tv',{command, key:state.video?.key, revision:state.revision, ...data});
    if (!ok) message.textContent = status.lastElementChild.textContent;
  }

  function submit(command) {
    const item = parse(link.value);
    if (!item) {
      message.textContent = 'Bitte einen gültigen YouTube-Link einfügen.';
      return;
    }
    send(command,item);
    link.value = '';
  }
  byId('tv-form').onsubmit = event => {
    event.preventDefault();
    submit('play');
  };
  byId('tv-add').onclick = () => submit('add');
  link.oninput = () => {
    const item = parse(link.value);
    if (item) send('suggest',item);
  };

  function renderList() {
    const list = byId('tv-list');
    list.replaceChildren();
    function row(item,suggestion,replay = false) {
      const entry = document.createElement('div');
      const play = document.createElement('button');
      const thumb = new Image();
      thumb.src = 'https://i.ytimg.com/vi/'+item.code+'/mqdefault.jpg';
      thumb.alt = '';
      play.append(thumb, (suggestion?'Vorschlag von ':'Von ')+item.from+' · '+item.code);
      const extra = document.createElement('button');
      extra.textContent = suggestion || replay ? '+ Anstellen' : 'Entfernen';
      const add = () => {
        if (suggestion || replay) send('add',{code:item.code,start:item.start});
        else send('remove',{key:item.key});
      };
      extra.onclick = add;
      let held = false, timer;
      if (suggestion) {
        play.oncontextmenu = event => {
          event.preventDefault();
          clearTimeout(timer);
          if (!held) add();
          held = true;
        };
        play.onpointerdown = event => {
          held = false;
          if (event.pointerType === 'touch') timer = setTimeout(() => { held = true; add(); },550);
        };
        play.onpointerup = play.onpointercancel = play.onpointerleave = () => clearTimeout(timer);
      }
      play.onclick = () => {
        if (held) return;
        if (suggestion || replay) send('play',{code:item.code,start:item.start});
        else send('pick',{key:item.key});
      };
      if (replay) play.prepend('▶ ');
      entry.append(play,extra);
      list.append(entry);
    }
    if (state.suggestion) row(state.suggestion,true);
    if (state.queue.length) {
      const heading = document.createElement('h3');
      heading.textContent = 'Warteschlange · '+state.queue.length;
      list.append(heading);
      state.queue.forEach(item=>row(item,false));
    }
    if (state.recent?.length) {
      const heading = document.createElement('h3');
      heading.textContent = 'Zuletzt gespielt';
      list.append(heading);
      state.recent.forEach(item => row(item, false, true));
    }
  }

  function layout() {
    panel.hidden = !expanded && !state.video;
    room.classList.toggle('watching',expanded);
    room.classList.toggle('docked',!expanded && !!state.video);
    screen.classList.toggle('on',!!state.video);
    byId('standby').hidden = !!state.video;
    byId('tv-toggle').disabled = byId('tv-full').disabled = !state.video;
    for (const button of panel.querySelectorAll('[data-seconds]')) button.disabled = !state.video;
    byId('tv-next').disabled = !state.queue.length;
    byId('tv-toggle').textContent = state.playing ? 'Pause' : 'Abspielen';
  }
  function adjustVolume() {
    if (ready) player.setVolume(expanded ? +volume.value : Math.round(volume.value*.3));
  }
  volume.oninput = () => {
    if (ready && player.isMuted()) player.unMute();
    adjustVolume();
  };
  for (const button of panel.querySelectorAll('[data-seconds]')) {
    button.onclick = () => {
      const duration = ready && player.getDuration() || 604800;
      send('seek',{time:Math.min(duration,Math.max(0,current()+Number(button.dataset.seconds)))});
    };
  }
  function open(value) {
    if (value === expanded) return;
    if (ready && expanded) volume.value = player.getVolume();
    expanded = value;
    layout();
    adjustVolume();
    if (value) {
      panel.scrollTop = 0;
      if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({block:'start'});
      action('watch');
      byId('tv-close').focus({preventScroll:true});
    } else screen.focus({preventScroll:true});
  }
  screen.onclick = () => open(true);
  byId('tv-close').onclick = () => open(false);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && expanded && !document.fullscreenElement && !byId('lounge').hidden) open(false);
  });
  byId('tv-full').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (byId('glass').requestFullscreen) byId('glass').requestFullscreen();
    else message.textContent = 'Vollbild direkt im YouTube-Player wählen.';
  };
  byId('tv-off').onclick = byId('tv-dock-off').onclick = () => send('off');
  byId('tv-next').onclick = () => send(state.video?'next':'pick',{key:state.video?.key ?? state.queue[0]?.key});
  byId('tv-toggle').onclick = () => send(state.playing?'pause':'resume',{time:current()});

  function expected() {
    return state.position + (state.playing && !state.waiting ? (performance.now()-anchor)/1000 : 0);
  }
  function current() {
    return ready ? player.getCurrentTime() || 0 : expected();
  }
  function running() {
    return state.playing && (!state.waiting || state.waiting===client.id);
  }
  function reconcile(force=false) {
    if (!ready || !state.video || blocked) return;
    const target = expected();
    const mode = player.getPlayerState();
    if (mode===3 && running() && !force) return;
    if (force || (Math.abs(current()-target)>1.1 && performance.now()-lastCorrection>2500)) {
      lastCorrection = performance.now();
      ignoreUntil = performance.now()+900;
      player.seekTo(target,true);
    }
    if (running() && (mode===2 || mode===5 || mode===-1)) player.playVideo();
    if (!running() && mode!==2) player.pauseVideo();
  }
  function changed(event) {
    if (!ready || !state.video || event.target!==player) return;
    clearTimeout(bufferTimer);
    clearTimeout(pauseTimer);
    pauseTimer = null;
    const mode = event.data;
    const time = current();
    if (mode===0 && state.playing && !blocked) return void send('ended');
    if (mode===3 && running()) {
      bufferTimer = setTimeout(() => {
        if (ready && state.playing && !state.waiting && player.getPlayerState()===3) send('buffer',{time:current()});
      },750);
    }
    if (mode===1) {
      if (state.recent?.[0]?.key !== state.video.key) void send('played');
      if (blocked) {
        blocked = false;
        reconcile(true);
      }
      message.textContent = '';
      if (state.waiting===client.id) return void send('ready');
      if (state.waiting) return player.pauseVideo();
      if (!state.playing) {
        if (performance.now()<ignoreUntil) player.pauseVideo();
        else send('resume',{time});
      }
    }
    if (mode===2 && running() && performance.now()>ignoreUntil) {
      pauseTimer = setTimeout(() => {
        pauseTimer = null;
        if (ready && running() && player.getPlayerState()===2) send('pause',{time:current()});
      },220);
    }
  }

  function api() {
    if (window.YT?.Player) return Promise.resolve();
    if (!loading) loading = new Promise((resolve,reject) => {
      window.onYouTubeIframeAPIReady = resolve;
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.onerror = reject;
      document.head.append(script);
    });
    return loading;
  }
  async function load() {
    clearTimeout(bufferTimer);
    clearTimeout(pauseTimer);
    pauseTimer = null;
    if (ready && expanded) volume.value = player.getVolume();
    clearTimeout(loadTimeout);
    blocked = false;
    ready = false;
    previousTick = 0;
    player?.destroy();
    if (!byId('player')) {
      const mount = document.createElement('div');
      mount.id = 'player';
      byId('glass').append(mount);
    }
    player = null;
    loadedKey = state.video?.key;
    if (!state.video) {
      message.textContent = '';
      return;
    }
    const item = state.video;
    message.textContent = 'YouTube wird geladen …';
    loadTimeout = setTimeout(() => {
      if (!ready) message.textContent = 'YouTube antwortet nicht. Prüfe die Verbindung oder versuche es erneut.';
    },12000);
    try {
      await api();
      if (loadedKey!==item.key) return;
      player = new YT.Player('player',{
        host:'https://www.youtube-nocookie.com',
        videoId:item.code, width:'100%', height:'100%',
        playerVars:{origin:location.origin, playsinline:1, start:Math.floor(expected()), rel:0},
        events:{
          onReady(event) {
            if (event.target!==player) return;
            clearTimeout(loadTimeout);
            message.textContent = '';
            ready = true;
            adjustVolume();
            reconcile(true);
          },
          onStateChange:changed,
          onAutoplayBlocked() { blocked = true; message.textContent = 'Zum Mitsehen im Video auf Play tippen.'; },
          onError() { blocked = true; message.textContent = 'YouTube kann dieses Video hier nicht abspielen. Wähle einen anderen Link.'; },
        },
      });
    } catch {
      clearTimeout(loadTimeout);
      loading = null;
      message.textContent = 'YouTube konnte nicht geladen werden. Bitte erneut versuchen.';
    }
  }
  function sync(value) {
    if (!value) return;
    const revision = state.revision;
    const wasWaiting = state.waiting;
    state = value;
    movieActive = Boolean(state.video);
    for (const guest of guests.values()) {
      avatars.get(guest.id).element.classList.toggle('popcorn', movieActive && Boolean(guest.popcorn));
    }
    anchor = performance.now();
    layout();
    renderList();
    if (wasWaiting || state.waiting || state.revision!==revision) message.textContent = state.waiting?'Gemeinsame Ladepause …':'';
    if (loadedKey!==state.video?.key) {
      link.value = '';
      load();
    }
    else if (state.revision!==revision || wasWaiting!==state.waiting) {
      clearTimeout(pauseTimer);
      pauseTimer = null;
      previousTick = 0;
      reconcile(state.revision!==revision);
    }
  }
  function clock(data) {
    if (state.revision!==data.revision) return;
    state.position = data.position;
    anchor = performance.now();
    if (!state.waiting && !pauseTimer) reconcile();
  }
  // Native YouTube controls also allow seeking while paused.
  setInterval(() => {
    if (!ready || !state.video) return;
    if (expanded) volume.value = player.getVolume();
    const now = performance.now();
    const time = current();
    const elapsed = running() ? (now-previousTick)/1000 : 0;
    if (previousTick && now-previousTick<1200 && now>ignoreUntil && !state.waiting &&
        Math.abs(time-previousTime-elapsed)>1.2 && time>0) {
      send('seek',{time});
    }
    previousTime = time;
    previousTick = now;
  },350);
  return {sync,clock};
})();

map.parentElement.addEventListener('wheel', event => {
  if (event.ctrlKey) return;
  event.preventDefault();
  const rect = map.getBoundingClientRect();
  const old = rect.width / map.offsetWidth;
  const scale = Math.max(1,Math.min(3,old*Math.exp(-event.deltaY*.0015)));
  const left = rect.left - map.parentElement.getBoundingClientRect().left;
  const top = rect.top - map.parentElement.getBoundingClientRect().top;
  function offset(start, distance, size, available) {
    const margin = available-size*scale;
    return margin>=0 ? margin/2 : Math.max(margin,Math.min(0,start+distance*(1-scale/old)));
  }
  const x = offset(left,event.clientX-rect.left,map.offsetWidth,map.parentElement.clientWidth);
  const y = offset(top,event.clientY-rect.top,map.offsetHeight,map.parentElement.clientHeight);
  map.style.transform = 'translate('+(x-map.offsetLeft)+'px,'+(y-map.offsetTop)+'px) scale('+scale+')';
},{passive:false});
