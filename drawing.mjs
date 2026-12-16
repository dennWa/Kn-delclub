import { randomUUID, randomInt } from 'node:crypto';

const nouns = `Katze Hund Pferd Maus Elefant Löwe Tiger Zebra Kamel Giraffe Fuchs Hase Schildkröte
Schlange Pinguin Hai Delfin Wal Qualle Krabbe Fisch Seestern Ente Schwan Adler Eule Taube Papagei
Biene Wespe Ameise Käfer Schmetterling Raupe Schnecke Spinne Frosch Affe Panda Koala Känguru
Kuh Schaf Ziege Schwein Huhn Hahn Igel Eichhörnchen Bär Wolf Drache Einhorn Dinosaurier
Haus Burg Schloss Turm Brücke Leuchtturm Zelt Iglu Kirche Schule Krankenhaus Bahnhof Flughafen
Auto Bus Fahrrad Motorrad Traktor Flugzeug Rakete Schiff Boot Uboot Zug Hubschrauber Schlitten
Ampel Straße Tunnel Rad Reifen Lenkrad Anker Kompass Koffer Rucksack Schlüssel Tür Fenster
Sofa Bett Tisch Stuhl Lampe Kamin Fernseher Telefon Kamera Computer Tastatur Uhr Wecker Kerze
Buch Zeitung Brief Stift Pinsel Schere Papier Kalender Brille Schirm Hut Krone Mütze Hose
Kleid Schuh Socke Handschuh Schal Ring Kette Tasche Gürtel Hemd Jacke Zahnbürste Seife Dusche
Badewanne Spiegel Besen Hammer Säge Leiter Schaufel Eimer Magnet Schraube Nagel Werkzeugkasten
Sonne Mond Stern Wolke Regen Regenbogen Blitz Schneemann Schneeflocke Berg Vulkan Insel Palme
Baum Blume Pilz Blatt Kaktus Rose Gras Wald Meer Welle Fluss Wasserfall Strand Muschel Sandburg
Apfel Birne Banane Orange Ananas Kirsche Erdbeere Melone Zitrone Traube Karotte Gurke Tomate
Kartoffel Kürbis Zwiebel Mais Brot Brötchen Brezel Kuchen Keks Schokolade Bonbon Eis Pizza
Knödel Käse Wurst Ei Salat Suppe Hamburger Pommes Popcorn Honig Marmelade Milch Kaffee Tee
Tasse Teller Messer Gabel Löffel Topf Pfanne Flasche Glas Kühlschrank Toaster Herd Wasserkocher
Herz Auge Nase Mund Ohr Hand Fuß Zahn Zunge Gehirn Skelett Geist Roboter Clown Pirat Fee
Hexe König Prinzessin Ritter Astronaut Feuerwehrmann Schneekugel Geschenk Luftballon Torte
Gitarre Klavier Trommel Geige Trompete Mikrofon Kopfhörer Note Ball Tor Fußball Tennisball
Skateboard Ski Würfel Puzzle Schachbrett Teddybär Schaukel Rutsche Karussell Achterbahn
Windmühle Segelboot Heißluftballon Schneeball Schatztruhe Zauberstab Regenmantel Sonnenblume`.split(/\s+/);

const normalize = word => word.toLowerCase().trim().replaceAll('ß','ss')
  .replaceAll('ü','ue').replaceAll('ö','oe').replaceAll('ä','ae').replace(/[ -]/g,'');
const related = ['katze kater kaetzchen mieze', 'hund welpe ruede huendin', 'pferd pony hengst stute',
  'huhn hahn kueken', 'kuh rind stier', 'hase kaninchen', 'auto wagen pkw', 'schiff boot segelboot',
  'sonne mond stern', 'loewe tiger', 'schaf lamm', 'maus ratte', 'haus huette', 'ente schwan',
  'fahrrad rad', 'burg schloss', 'koenig koenigin krone', 'torte kuchen'].map(group => group.split(' '));

function close(a, b) {
  if (related.some(group => group.includes(a) && group.includes(b))) return true;
  if (Math.min(a.length,b.length) < 3) return false;
  if (a.includes(b) || b.includes(a)) return true;
  let row = Array.from({length:b.length+1}, (_,i) => i);
  for (const letter of a) {
    const next = [row[0]+1];
    for (let i=0; i<b.length; i++) {
      next.push(Math.min(next[i]+1,row[i+1]+1,row[i]+Number(letter!==b[i])));
    }
    row = next;
  }
  return row.at(-1) <= (b.length >= 6 ? 2 : 1);
}

export function drawingTable(tell) {
  const members = new Map();
  let phase = 'waiting', turn = 0, rounds, seconds, deadline, timer, artist, word, id;
  let deck, history = [], lines = [], result, correct = false;
  const players = () => [...members.keys()];
  function view(player) {
    if (!members.has(player)) return null;
    return {
      phase, id, turn, total: rounds * members.size, seconds,
      remaining: deadline ? Math.max(0,deadline-Date.now()) : null,
      host: players()[0] === player, drawing: player === artist, artist: artist?.view.name,
      word: phase === 'playing' && artist !== player ? undefined : word,
      scores: players().map(p => [p.view.name,members.get(p)]), result, lines, correct,
    };
  }
  function sync() {
    for (const p of players()) tell(p,'paint',view(p));
  }
  function begin() {
    phase = 'playing';
    id = randomUUID();
    artist = players()[turn++ % members.size];
    word = deck.splice(randomInt(deck.length),1)[0];
    lines = [];
    history = [];
    result = '';
    correct = false;
    deadline = seconds ? Date.now()+seconds*1000 : null;
    if (seconds) timer = setTimeout(() => finish(), seconds*1000);
    sync();
  }
  function finish(winner) {
    clearTimeout(timer);
    deadline = null;
    if (winner) {
      members.set(winner,members.get(winner)+2);
      members.set(artist,members.get(artist)+1);
    }
    result = winner ? winner.view.name+' hat es erraten! +2 fürs Raten, +1 fürs Zeichnen.' : 'Keine Punkte in dieser Runde.';
    const last = turn === rounds*members.size;
    correct = Boolean(winner);
    if (correct || last) {
      phase = 'reveal';
      timer = setTimeout(() => {
        if (last) {
          phase = 'finished';
          sync();
        } else begin();
      }, last ? 1700 : 1400);
    } else phase = 'between';
    sync();
  }
  function leave(player) {
    if (!members.delete(player)) return;
    tell(player,'paint',null);
    if (phase !== 'waiting') {
      clearTimeout(timer);
      phase = 'waiting';
      id = artist = word = result = deadline = undefined;
      lines = [];
      history = [];
      for (const p of players()) members.set(p,0);
    }
    sync();
  }
  function act(player,a) {
    if (a.type === 'joinPaint') {
      if (members.has(player)) return;
      if (player.match || phase !== 'waiting' || members.size >= 8) return 'Der Tisch ist belegt oder du spielst noch Knödelkompass.';
      members.set(player,0);
      sync();
      return;
    }
    if (!members.has(player)) return;
    if (a.type === 'leavePaint') return leave(player);
    if (a.id !== id) return;
    if (a.type === 'startPaint' && players()[0] === player && members.size >= 2 && ['waiting','finished'].includes(phase)) {
      if (![0,30,60,90,120,180].includes(a.seconds) || ![1,2,3,5].includes(a.rounds)) return;
      seconds = a.seconds;
      rounds = a.rounds;
      turn = 0;
      deck = [...nouns];
      for (const p of players()) members.set(p,0);
      return begin();
    }
    if (phase === 'between' && a.type === 'nextPaint') return begin();
    if (phase !== 'playing') return;
    if (deadline && Date.now() >= deadline) return finish();
    if (player !== artist) {
      if (a.type !== 'answerPaint' || typeof a.text !== 'string') return;
      const text = a.text.trim().slice(0,80);
      const guess = normalize(text);
      if (!guess) return;
      if (guess === normalize(word)) return finish(player);
      lines.push(player.view.name+' · '+text);
      if (close(guess,normalize(word))) lines.push('Du bist nah dran!');
      lines = lines.slice(-30);
      return sync();
    }
    if (a.type === 'passPaint') return finish();
    if (a.type !== 'ink') return;
    const {tool,color,size,points} = a;
    if (!['brush','line','rect','oval','fill','clear','undo'].includes(tool)) return;
    if (typeof color !== 'string' || !/^#[a-f0-9]{6}$/i.test(color) || !Number.isInteger(size) || size<1 || size>64) return;
    if (!Array.isArray(points) || points.length>200 || points.length%2 || points.some(n=>!Number.isInteger(n)||n<0||n>960)) return;
    if (!['clear','undo'].includes(tool) && points.length<4) return;
    if (tool === 'undo') {
      while (history.pop()?.continued) {}
    } else {
      if (history.length>=6000) return 'Zeichenlimit erreicht.';
      history.push({tool,color,size,points,continued:a.continued===true});
    }
    for (const p of players()) {
      if (p!==player) tell(p,'ink',{id,stroke:tool==='undo'?{tool}:history.at(-1)});
    }
  }
  return {act,leave,view,history:()=>history};
}
