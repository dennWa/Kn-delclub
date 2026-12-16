const Studio = (() => {
  const canvas = byId('sheet');
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const pigment = byId('pigment');
  const error = byId('paintError');
  const {width,height} = canvas;
  let state, end, drag, snapshot;
  let strokes = [];
  let queue = Promise.resolve();

  function fill(x,y,color) {
    const image = ctx.getImageData(0,0,width,height);
    const pixels = new Uint32Array(image.data.buffer);
    const start = y*width+x;
    const source = pixels[start];
    const replacement = new Uint32Array(new Uint8Array([...color.slice(1).match(/../g).map(hex=>parseInt(hex,16)),255]).buffer)[0];
    if (source === replacement) return;
    const pending = [start];
    function add(index) {
      if (pixels[index] !== source) return;
      pixels[index] = replacement;
      pending.push(index);
    }
    pixels[start] = replacement;
    while (pending.length) {
      const i = pending.pop();
      if (i%width) add(i-1);
      if (i%width !== width-1) add(i+1);
      add(i-width);
      add(i+width);
    }
    ctx.putImageData(image,0,0);
  }

  function paint({tool,points,color,size}) {
    if (tool === 'clear') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0,0,width,height);
      return;
    }
    const [x,y,a,b] = points;
    if (tool === 'fill') return fill(x,y,color);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    if (tool === 'rect') ctx.rect(x,y,a-x,b-y);
    else if (tool === 'oval') ctx.ellipse((x+a)/2,(y+b)/2,Math.abs(a-x)/2,Math.abs(b-y)/2,0,0,Math.PI*2);
    else {
      ctx.moveTo(x,y);
      for (let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    }
    ctx.stroke();
  }
  function redraw() {
    paint({tool:'clear'});
    strokes.forEach(paint);
  }
  function apply(stroke) {
    if (stroke.tool === 'undo') {
      while (strokes.pop()?.continued) {}
      redraw();
    } else {
      strokes.push(stroke);
      paint(stroke);
    }
  }
  function send(type,data={}) {
    const id = state?.id;
    error.textContent = '';
    queue = queue.then(async () => {
      if (type === 'ink' && id !== state?.id) return;
      if (!await action(type,{...data,id})) error.textContent = status.lastElementChild.textContent;
    });
  }
  function commit(stroke) {
    apply(stroke);
    send('ink',stroke);
  }
  function stroke(tool,points=[]) {
    return {tool:tool==='eraser'?'brush':tool,color:tool==='eraser'?'#ffffff':pigment.value,size:Number(byId('width').value),points};
  }
  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return [Math.max(0,Math.min(width-1,Math.floor((event.clientX-rect.left)*width/rect.width))),
      Math.max(0,Math.min(height-1,Math.floor((event.clientY-rect.top)*height/rect.height)))];
  }
  function flush() {
    if (!drag || drag.tool !== 'brush' || drag.points.length<4) return;
    commit({...drag});
    drag.points = drag.points.slice(-2);
    drag.continued = true;
  }
  setInterval(flush,65);
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button!==0 || !state?.drawing || state.phase!=='playing') return;
    const pos = point(event);
    const tool = byId('tool').value;
    if (tool==='fill') return commit(stroke(tool,[...pos,...pos]));
    canvas.setPointerCapture(event.pointerId);
    drag = stroke(tool,[...pos,...pos]);
    if (drag.tool!=='brush') snapshot = ctx.getImageData(0,0,width,height);
  };
  canvas.onpointermove = event => {
    if (!drag || !event.isPrimary) return;
    if (drag.tool==='brush') {
      drag.points.push(...point(event));
      paint({...drag,points:drag.points.slice(-4)});
      if (drag.points.length>=198) flush();
    } else {
      ctx.putImageData(snapshot,0,0);
      drag.points.splice(2,2,...point(event));
      paint(drag);
    }
  };
  canvas.onpointerup = canvas.onpointercancel = event => {
    if (!drag || !event.isPrimary) return;
    if (drag.tool==='brush') flush();
    else {
      ctx.putImageData(snapshot,0,0);
      commit(drag);
    }
    drag = snapshot = null;
  };
  for (const id of ['undo','clear']) byId(id).onclick = () => commit(stroke(id));
  for (const color of '302635 737177 b9b9bc ffffff 74382b b97849 f7cea4 d42640 ff798e f67428 ffce24 95cf39 178352 28cebd 008ddd 293ba6 8642c2 e2459a'.split(' ')) {
    const button = document.createElement('button');
    button.style.background = '#'+color;
    button.setAttribute('aria-label','Farbe #'+color);
    button.onclick = () => { pigment.value = '#'+color; };
    byId('palette').append(button);
  }

  function tick() {
    byId('clock').textContent = end ? Math.max(0,Math.ceil((end-Date.now())/1000))+' s' : '∞';
  }
  setInterval(tick,250);
  function sync(value) {
    if (state?.id !== value?.id) {
      strokes = [];
      redraw();
      byId('answer').value = '';
    }
    const newHit = value?.phase === 'reveal' && value.correct && state?.phase !== 'reveal';
    state = value;
    byId('easel').classList.toggle('correct-drawing', Boolean(state?.phase === 'reveal' && state.correct));
    if (newHit && !byId('games').hidden && !byId('studio').hidden) GameEffects.chime();
    const waiting = !state || state.phase==='waiting';
    const finished = state?.phase==='finished';
    const active = state?.phase==='playing';
    if (!active) drag = snapshot = null;
    byId('leavePaint').hidden = !state;
    byId('joinPaint').hidden = !!state || staticPreview;
    byId('paintSetup').hidden = !waiting && !finished;
    byId('settings').hidden = byId('startPaint').hidden = !state?.host;
    byId('startPaint').disabled = !state || state.scores.length<2;
    byId('startPaint').textContent = finished ? 'Noch einmal spielen' : 'Spiel starten';
    byId('easel').hidden = waiting;
    const scores = state?.scores ?? [];
    byId('scores').replaceChildren(...scores.map(([name,score])=>{
      const item = document.createElement('span');
      item.textContent = waiting ? name : name+' · '+score;
      return item;
    }));
    const hint = byId('waiting');
    hint.textContent = staticPreview ? 'Öffne die Live-Lounge für Montagsmaler.' : 'Nehmt gemeinsam an diesem Tisch Platz.';
    if (!state) return;
    hint.textContent = state.host ? 'Alle dabei? Ab zwei Knödeln geht’s los.' : 'Warte auf den Spielstart …';
    if (waiting) return;
    if (finished) {
      const max = Math.max(...scores.map(item=>item[1]));
      hint.textContent = 'Gewonnen mit '+max+' Punkten · '+scores.filter(item=>item[1]===max).map(item=>item[0]).join(' & ');
    }
    end = state.remaining===null ? null : Date.now()+state.remaining;
    tick();
    byId('clock').hidden = !active;
    byId('prompt').textContent = active ? (state.drawing ? 'Zeichne „'+state.word+'“' : state.artist+' zeichnet') : 'Gesucht war „'+state.word+'“';
    byId('tools').hidden = !active || !state.drawing;
    canvas.classList.toggle('drawing',active && state.drawing);
    byId('turn').textContent = 'Bild '+state.turn+' von '+state.total;
    byId('paintForm').hidden = !active || state.drawing;
    byId('resolution').textContent = state.result;
    byId('nextPaint').hidden = state.phase!=='between';
    const log = byId('guesses');
    log.textContent = state.lines.join('\n');
    log.scrollTop = log.scrollHeight;
  }
  for (const id of ['joinPaint','leavePaint','passPaint','nextPaint']) byId(id).onclick = () => send(id);
  byId('startPaint').onclick = () => send('startPaint',{seconds:+byId('duration').value,rounds:+byId('cycles').value});
  byId('paintForm').onsubmit = event => {
    event.preventDefault();
    send('answerPaint',{text:byId('answer').value});
    byId('answer').value = '';
    byId('answer').focus();
  };
  sync(null);
  return {
    sync,
    restore(value,history) {
      sync(value);
      strokes = history ?? [];
      redraw();
    },
    ink({id,stroke}) {
      if (state?.id===id) apply(stroke);
    },
  };
})();
