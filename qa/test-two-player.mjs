// Reusable 0.1.5 regression: VM, local Chromium, or explicit live Chromium.
// Exits nonzero at the first violated assertion. Never logs seat tokens.
import assert from 'node:assert/strict';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';

const args=process.argv.slice(2);
const flag=name=>{const i=args.indexOf(name);return i<0?null:args[i+1]||null;};
if(args.includes('--help')){
  console.log('node --experimental-vm-modules qa/test-two-player.mjs --vm [--root PATH]\nnode qa/test-two-player.mjs --browser [--root PATH]\nnode qa/test-two-player.mjs --live https://published-site/ [--api https://expected-room-service] [--root PATH]');
  process.exit(0);
}
const root=resolve(flag('--root')||resolve(dirname(fileURLToPath(import.meta.url)),'..'));
const liveUrl=flag('--live');
const mode=args.includes('--live')?'live':args.includes('--browser')?'browser':'vm';
if(args.includes('--live')&&(!liveUrl||new URL(liveUrl).protocol!=='https:'))throw Error('--live requires an explicit HTTPS site URL.');
const {legal,act,newGame}=await import(pathToFileURL(resolve(root,'engine.mjs')));
const {API}=await import(pathToFileURL(resolve(root,'config.mjs')));
const api=flag('--api')||API;
if(mode==='live'&&new URL(api).protocol!=='https:')throw Error('Live API must be HTTPS.');
const readme=await readFile(resolve(root,'README.md'),'utf8');
assert.match(readme,/# Tavli Web 0\.1\.5\b/,'Expected the 0.1.5 source checkout (adapt selectors before testing another build).');
let driver,group='startup',passes=0;
const report=(label)=>{passes++;console.log('PASS '+String(passes).padStart(2,'0')+' '+label);};
const keys=[1,2,3].map(i=>'tavli-slot-'+i);
const safe=(message)=>String(message).replace(/\b[A-Fa-f0-9]{32,}\b/g,'[redacted]').replace(/Bearer\s+\S+/gi,'Bearer [redacted]');
const started=Date.now();
const timeout=Number(process.env.TAVLI_TIMEOUT_MS||45000);
assert.ok(Number.isFinite(timeout)&&timeout>=1000,'Invalid timeout');
async function until(label,fn){
  const deadline=Date.now()+timeout;
  do{
    const v=await fn();
    if(v)return v;
    await driver.pump();
  }while(Date.now()<deadline);
  throw Error('Timed out: '+label);
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function slots(c){return Promise.all(keys.map(k=>c.storage(k)));}

// Decode the actually rendered SVG/controls rather than reading app internals.
function decodeBoard(html){
  const b=Array(24).fill(null),bar=[null,null];
  for(const m of html.matchAll(/<g\b[^>]*data-point="(\d+)"[^>]*>([\s\S]*?)<\/g>/g)){
    const index=Number(m[1]), inner=m[2];
    if(index===24){
      const nums=[...inner.matchAll(/<text\b[^>]*>(\d+)<\/text>/g)].map(x=>Number(x[1]));
      if(nums.length===2){bar[0]=nums[1];bar[1]=nums[0];}
    }else{
      const cs=[...inner.matchAll(/<circle\b[^>]*fill="([^"]+)"[^>]*>/g)];
      b[index]=cs.reduce((n,c)=>n+(c[1]==='#fff'?1:c[1]==='#151515'?-1:999),0);
    }
  }
  const dice=html.match(/<span[^>]*class="dice"[^>]*>([^<]*)<\/span>/)?.[1];
  const off=html.match(/(?:Off|Μαζεμένα):\s*(\d+)\s*\/\s*(\d+)/);
  const cube=html.match(/<span>×(\d+)<\/span>/);
  const title=html.match(/<h2>([^<]+)<\/h2>/)?.[1]||'';
  const turn=title.match(/(?:Player|Παίκτης) (\d+)/);
  if(b.includes(null)||bar.includes(null)||dice===undefined||!off||!cube||!turn)return null;
  return {b,bar,off:[Number(off[1]),Number(off[2])],dice:[...dice].filter(d=>'⚀⚁⚂⚃⚄⚅'.includes(d)).map(d=>'⚀⚁⚂⚃⚄⚅'.indexOf(d)+1),cube:Number(cube[1]),turn:Number(turn[1])-1};
}
const rendered=s=>({b:s.b,bar:s.bar,off:s.off,dice:s.dice,cube:s.cube,turn:s.winner??s.turn});
async function board(c,s,label){
  await until(label,async()=>same(decodeBoard(await c.html()),rendered(s)));
}
async function status(c,code,count,seat){
  await until('room status',async()=>{
    const h=await c.html(), s=h.match(/<div class="status">([^<]*)<\/div>/)?.[1]||'';
    return s.includes(code+' · '+count+'/2 ·') && (s.includes('You are P'+(seat+1))||s.includes('Είσαι ο Π'+(seat+1)));
  });
}
async function waitButton(c,id,enabled){
  await until('button '+id+' enabled='+enabled,async()=>await c.exists(id)&&await c.disabled(id)===!enabled);
}
async function response(c,from,path,method='POST'){
  const r=await until(method+' '+path,()=>c.calls.slice(from).find(r=>r.path===path&&r.method===method&&(r.failed||(r.json&&r.headers))));
  if(r.failed||r.status<200||r.status>=300)throw Error(method+' '+path+' failed (HTTP '+(r.status??'network')+')');
  assert.ok(r.json.state&&Number.isSafeInteger(r.json.revision),'Invalid response shape');
  return r;
}
async function actUI(c,path,prior,action){
  const from=c.calls.length;
  if(action.type==='move'){
    await c.point(action.from);
    if(action.to===25)await c.click('off');else await c.point(action.to);
  }else await c.click(action.type);
  const r=await response(c,from,path);
  assert.deepEqual(r.body,action,'Wrong action request');
  assert.equal(r.headers['x-revision'],String(prior.revision),'Missing/stale request revision');
  assert.ok(r.headers.authorization==='Bearer '+await c.storage('tavli-room-'+prior.code),'Action did not use its seat token');
  assert.ok(r.json.revision>prior.revision,'Revision did not advance');
  if(action.type!=='roll')assert.deepEqual(r.json.state,act(prior.state,action),'Server state not the expected legal action result');
  else {
    assert.equal(r.json.state.rolled,true);
    assert.ok([2,4].includes(r.json.state.dice.length));
    assert.ok(r.json.state.dice.every(d=>Number.isInteger(d)&&d>=1&&d<=6));
    const [x,y]=r.json.state.dice;let i=0;
    assert.deepEqual(r.json.state,act(prior.state,action,()=>[x,y][i++]),'Unexpected roll transition');
  }
  await board(c,r.json.state,'actor board after '+action.type);
  return r.json;
}
async function seed(c,lang){
  await c.goto(driver.url);
  if(lang==='el'){
    await c.click('settings');await c.click('lang');await c.click('back');
  }
  await c.click('new');await c.click('local');
  await board(c,newGame(),'fresh local game');
  const save=async i=>{await c.click('save');await c.click('slot'+i);return JSON.parse(await c.storage(keys[i-1]));};
  const a=await save(1);
  await c.click('roll');
  const b=await save(2);
  assert.equal(b.s.rolled,true);
  const m=legal(b.s)[0];assert.ok(m,'No opening move');
  await c.point(m.from);await c.point(m.to);
  const d=await save(3);
  assert.deepEqual(d.s,act(b.s,{type:'move',...m}));
  assert.equal(a.mode,'local');assert.equal(b.mode,'local');assert.equal(d.mode,'local');
  assert.equal(c.calls.length,0,'A local save/game contacted the room service');
  await c.click('back');
  return slots(c);
}
async function assertSlots(c,expected,label){
  // Strings, including timestamps, must match byte for byte.
  assert.ok(same(await slots(c),expected),label+': saved slot bytes changed');
}
async function rejoin(c,code,seat,token,prior,byCode=false){
  await c.reload();
  await until('join screen after reload',()=>c.exists('code'));
  assert.equal(await c.value('code'),code,'Room code was not restored from URL');
  assert.ok(await c.storage('tavli-room-'+code)===token,'Seat token lost during refresh');
  if(byCode)await c.fill('code',code.toLowerCase());
  const from=c.calls.length;await c.click('join');
  const r=await response(c,from,'/api/room/'+code+'/join');
  assert.ok(r.headers.authorization==='Bearer '+token,'Rejoin did not send original seat token');
  assert.equal(r.json.seat,seat,'Rejoin switched seats');assert.equal(r.json.count,2);
  assert.ok(!r.json.token||r.json.token===token,'Rejoin unexpectedly changed token');
  assert.ok(await c.storage('tavli-room-'+code)===token,'Stored token was replaced');
  assert.equal(r.json.revision,prior.revision,'Rejoin changed or lost game revision');
  assert.deepEqual(r.json.state,prior.state,'Rejoin changed game state');
  await board(c,prior.state,'restored board');await status(c,code,2,seat);
  return r.json;
}
async function loadAll(c,original){
  const from=c.calls.length;
  for(let i=1;i<=3;i++){
    await c.click('load');await c.click('slot'+i);
    const saved=JSON.parse(original[i-1]);
    await board(c,saved.s,'load local slot '+i);
    assert.ok(await c.exists('save'),'Loaded slot is not local');
    assert.ok(!await c.exists('invite'),'Local load shows online UI');
    await c.click('back');
  }
  assert.equal(c.calls.length,from,'Loading local games contacted room API');
  await assertSlots(c,original,'after local loads');
}
try{
  console.log('Tavli 0.1.5 two-player QA | mode='+mode);
  driver=mode==='vm'?await (await import('./driver-vm.mjs')).makeVM(root):
    await (await import('./driver-browser.mjs')).makeBrowser(root,{liveUrl,api});
  const a=await driver.client(),b=await driver.client();
  group='isolated local saves';
  const sa=await seed(a,'en'),sb=await seed(b,'el');
  assert.ok(sa.every(Boolean)&&sb.every(Boolean));report('EN + EL: three real local saves per player; no room API requests');

  group='create & invite';
  await a.click('online');
  const start=a.calls.length;await a.click('create');
  const created=(await response(a,start,'/api/room')).json;
  const code=created.code, key='tavli-room-'+code;
  assert.match(code,/^[A-F0-9]{12}$/);assert.equal(created.seat,0);assert.equal(created.count,1);
  await status(a,code,1,0);await waitButton(a,'roll',false);
  const invite=await a.value('invite'),u=new URL(invite);
  assert.equal(u.searchParams.get('room'),code);assert.equal(u.origin,new URL(driver.url).origin);
  assert.equal(u.pathname,new URL(driver.url).pathname);
  assert.ok(!u.searchParams.has('token'));
  const ta=await a.storage(key);assert.ok(typeof ta==='string'&&ta.length>0);
  assert.ok(!invite.includes(ta),'Seat token leaked in invite');
  assert.equal(await b.storage(key),null,'Player B already has Player A token');
  await a.click('copy');
  if(a.clipboard)assert.equal(await a.clipboard(),invite);
  report('Create room, invitation link, host seat, roll blocked while waiting');

  group='guest join';
  await b.goto(invite);
  assert.equal(await b.value('code'),code,'Invite did not prefill guest code');
  await b.fill('code',code.toLowerCase());
  let from=b.calls.length;await b.click('join');
  let room=(await response(b,from,'/api/room/'+code+'/join')).json;
  assert.equal(room.count,2);assert.equal(room.seat,1);
  await status(b,code,2,1);
  const tb=await b.storage(key);assert.ok(tb&&tb!==ta,'Guest must have its own token');
  await status(a,code,2,0);
  await board(a,room.state,'host receives guest');await board(b,room.state,'guest opening board');
  const clients=[a,b],tokens=[ta,tb],path='/api/room/'+code+'/action';
  for(const [i,c] of clients.entries()){
    await waitButton(c,'roll',i===room.state.turn);
    assert.ok(!await c.exists('save')&&!await c.exists('undo'),'Online exposes local save/undo');
  }
  report('Invitation opens guest join; distinct seats/tokens, both boards synchronized');
  report('Online Save/Undo hidden; only correct player can roll');

  group='first roll and move';
  room=await actUI(clients[room.state.turn],path,room,{type:'roll'});
  for(const c of clients)await board(c,room.state,'opening roll propagated');
  const first=room.state.turn,second=1-first;
  let m=legal(room.state)[0];assert.ok(m,'Missing legal opening move');
  room=await actUI(clients[first],path,room,{type:'move',...m});
  for(const c of clients)await board(c,room.state,'first move propagated');
  await assertSlots(a,sa,'after online move A');await assertSlots(b,sb,'after online move B');
  report('Real roll + legal checker move, revision increases and both boards agree');

  group='refresh both seats';
  await rejoin(clients[first],code,first,tokens[first],room);
  await rejoin(clients[second],code,second,tokens[second],room,true);
  assert.ok(await a.storage(key)!==await b.storage(key));
  for(const c of clients)await board(c,room.state,'both seats after refresh');
  report('Both players reload independently; URL prefill, original seat/token, state and revision retained');

  group='connection loss and catch-up';
  const waiting=clients[second],playing=clients[first];
  await waiting.setOffline(true);
  await until('actual failed polling request',()=>waiting.calls.some(r=>r.failed&&r.method==='GET'&&r.path==='/api/room/'+code));
  m=legal(room.state)[0];
  room=await actUI(playing,path,room,m?{type:'move',...m}:{type:'end'});
  assert.ok(!same(decodeBoard(await waiting.html()),rendered(room.state)),'Offline board unexpectedly received new state');
  await waiting.setOffline(false);
  await board(waiting,room.state,'offline player catches up when back online');
  report('Temporary network loss, failed poll, opponent moves, automatic catch-up without losing seat');

  group='continue on other seat';
  while(room.state.turn===first){
    m=legal(room.state)[0];
    room=await actUI(playing,path,room,m?{type:'move',...m}:{type:'end'});
  }
  assert.equal(room.state.turn,second);
  await board(waiting,room.state,'next turn propagated');await waitButton(waiting,'roll',true);
  await waitButton(playing,'roll',false);
  room=await actUI(waiting,path,room,{type:'roll'});
  m=legal(room.state)[0];assert.ok(m,'No legal move on next turn');
  room=await actUI(waiting,path,room,{type:'move',...m});
  for(const c of clients)await board(c,room.state,'other seat has continued game');
  report('End turn and second player rolls/moves after reconnect; no duplicate or reset');

  group='save isolation';
  await assertSlots(a,sa,'final A');await assertSlots(b,sb,'final B');
  await a.click('back');await b.click('back');
  assert.equal(new URL(a.url()).searchParams.has('room'),false);
  assert.equal(new URL(b.url()).searchParams.has('room'),false);
  assert.ok(await a.storage(key)===ta&&await b.storage(key)===tb,'Leaving removed room token');
  await loadAll(a,sa);await loadAll(b,sb);
  report('All six saved slots byte-identical and loadable after online play; no API calls on load');
  assert.equal(a.errors.length+b.errors.length,0,'Unexpected JS errors in test clients');
  report('No uncaught application errors');
  console.log('RESULT: '+passes+' scenario checkpoints passed in '+((Date.now()-started)/1000).toFixed(2)+' s');
}catch(e){
  console.error('FAIL ['+group+']: '+safe(e.message));
  console.error('RESULT: '+passes+' checkpoints passed before failure');process.exitCode=1;
}finally{await driver?.close();}
