import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const server = spawn(process.execPath, ['server.mjs'], { env: {...process.env, HOST:'127.0.0.1', PORT:'0'}, stdio:['ignore','pipe','inherit'] });
let output='';
const url = await new Promise((resolve,reject) => {
  server.stdout.on('data', chunk => {
    output += chunk;
    const match = output.match(/http:\/\/127\.0\.0\.1:\d+/);
    if (match) resolve(match[0]);
  });
  server.once('error', reject);
  server.once('exit', code => reject(new Error('Server exited: '+code)));
});
const clients=[];
try {
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function join(name) {
 const response=await fetch(url+'/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});
 const data=await response.json();const controller=new AbortController();
 const stream=await fetch(url+'/events?token='+data.token,{signal:controller.signal});
 const events=[];let acc='';
 (async()=>{try{for await(const chunk of stream.body){acc+=Buffer.from(chunk).toString();let i;while((i=acc.indexOf('\n\n'))!==-1) {let item=acc.slice(0,i);acc=acc.slice(i+2);let m=item.match(/^event: (.+)\ndata: (.+)$/s);if(m)events.push([m[1],JSON.parse(m[2])]);}}}catch{}})();
 clients.push(controller);
 return {...data,events,controller,last(type){return events.filter(e=>e[0]===type).at(-1)?.[1]},async action(type,opts={}) {const r=await fetch(url+'/action',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.token},body:JSON.stringify({type,...opts})});return [r.status,await r.json()]}};
}
const a=await join('Dennis'),b=await join('Lina'),c=await join('Test');
async function until(fn, timeout=10000){const t=Date.now();while(!fn()){if(Date.now()-t>timeout) throw Error('timeout '+fn);await pause(20);}}
await until(()=>a.last('room')&&b.last('room')&&c.last('room'));
assert.equal((await a.action('fourQueue',{join:true}))[0],200);
await until(()=>a.last('player')?.fourWaiting);
assert.equal((await b.action('fourQueue',{join:true}))[0],200);
await until(()=>a.last('four')?.id&&b.last('four')?.id);
assert.equal(a.last('four').seat,0);assert.equal(b.last('four').seat,1);assert.equal(c.last('four'),undefined);
const drop=async(p,column)=>{let g=p.last('four');await p.action('four',{command:'drop',id:g.id,moves:g.moves,column});};
await drop(b,4);await pause(100);assert.equal(a.last('four').moves,0);
for(let i=0;i<7;i++){await drop(i%2?b:a,i%2);await until(()=>a.last('four').moves===i+1&&b.last('four').moves===i+1);}
assert.equal(a.last('four').winner.length,4);assert.deepEqual(a.last('four').cells,b.last('four').cells);
let game=a.last('four');await a.action('four',{id:game.id,moves:game.moves,command:'again'});await until(()=>b.last('four').moves===0);assert.notEqual(b.last('four').id,game.id);
await b.action('four',{id:b.last('four').id,moves:0,command:'leave'});await until(()=>a.last('four')===null);
assert.equal((await a.action('invite',{target:b.id,game:'four'}))[0],200);await until(()=>b.last('game-request'));
assert.equal((await b.action('answer',{id:b.last('game-request').id,accept:true}))[0],200);await until(()=>a.last('four')?.id);assert.equal(b.last('four').id,a.last('four').id);
await a.action('four',{id:a.last('four').id,moves:0,command:'leave'});
assert.equal((await a.action('kitchen',{command:'cook'}))[0],200);await until(()=>b.last('kitchen')?.phase==='approaching');
assert.equal((await b.action('kitchen',{command:'cook'}))[0],409);
await until(()=>b.last('kitchen')?.phase==='cooking');
await until(()=>b.last('kitchen')?.phase==='ready');
assert.equal((await b.action('kitchen',{command:'collect'}))[0],200);
assert.equal((await c.action('kitchen',{command:'collect'}))[0],409);
await until(()=>a.last('player')?.id===b.id&&a.last('player')?.plate);
assert.equal(b.last('kitchen').phase,'idle');
await b.action('move',{x:300,y:250});await until(()=>a.last('player')?.id===b.id&&a.last('player').x===300);assert.equal(a.last('player').plate,true);
await b.action('kitchen',{command:'putAway'});await until(()=>a.last('player')?.id===b.id&&a.last('player').plate===false);
await a.action('kitchen',{command:'cook'});await a.action('move',{x:300,y:250});await until(()=>c.last('kitchen')?.phase==='idle');
assert.equal((await c.action('fourQueue',{join:true}))[0],200);await until(()=>c.last('player')?.fourWaiting);
await c.action('fourQueue',{join:false});await until(()=>c.last('player')?.fourWaiting===false);
console.log('PASS: 3 SSE clients, exactly 2 players, invitations, turns, win, rematch, leave, queue cancel, shared kitchen, competing pickup, move while carrying, put away, cancel cooking');
} finally {
 for(const c of clients)c.abort();
 server.kill();
 await once(server,'exit');
}
