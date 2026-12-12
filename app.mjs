import {newGame,act,legal,score} from './engine.mjs';import {API} from './config.mjs?v=014';
import {parseRoom,roomErrorCode,pollDelay} from './online-room.mjs?v=014';
const app=document.querySelector('#app');let lang=localStorage.getItem('tavli-lang')||'en',sound=localStorage.getItem('tavli-sound')!=='off',theme=localStorage.getItem('tavli-theme')||'dark',s=null,mode='local',selected=null,screen='menu',undo=[],room=null,token=null,seat=null,busy=false,epoch=0,pollingEpoch=null,cameFromOnline=false,roomUnavailable=false,nextPoll=0,failures=0;const tr=(en,el)=>lang==='el'?el:en;const btn=(id,t)=>`<button id="${id}">${t}</button>`;const $=id=>document.getElementById(id);const bind=(id,f)=>{if($(id))$(id).onclick=f};const title=()=>tr('Tavli','Τάβλι');function base(name,html,menu=false){document.documentElement.lang=lang;document.body.className=menu?'menu':theme==='light'?'light':'';app.innerHTML=`<header>${menu?'<img src="assets/icon-192.png" alt="">':''}<h1>${name}</h1></header>${html}`;bind('back',menuView)}const back=()=>btn('back',tr('Back to Menu','Πίσω στο μενού'));function menuView(){epoch++;screen='menu';room=null;token=null;seat=null;busy=false;roomUnavailable=false;nextPoll=0;failures=0;
const menuUrl=new URL(location.href);if(menuUrl.searchParams.has('room')&&cameFromOnline){menuUrl.searchParams.delete('room');history.replaceState(null,'',menuUrl);}cameFromOnline=false;base(title(),`<div class="menu-buttons">${btn('new',tr('NEW GAME','ΝΕΟ ΠΑΙΧΝΙΔΙ'))}${btn('load',tr('LOAD GAME','ΦΟΡΤΩΣΗ ΠΑΙΧΝΙΔΙΟΥ'))}${btn('online',tr('ONLINE','ONLINE'))}${btn('full',tr('FULL VERSION — App Store','ΠΛΗΡΗΣ ΕΚΔΟΣΗ — App Store'))}${btn('settings',tr('Settings / How to','Ρυθμίσεις / Πώς παίζεται'))}</div>`,true);bind('new',newView);bind('load',loadView);bind('online',onlineView);bind('full',fullView);bind('settings',settingsView)}function newView(){screen='new';base(title(),`${back()}<h2>${tr('New Game','Νέο παιχνίδι')}</h2><div class="row">${btn('ai',tr('Play Computer','Με υπολογιστή'))}${btn('local',tr('Two Players','Δύο παίκτες'))}</div>`);for(let m of ['ai','local'])bind(m,()=>{mode=m;s=newGame();undo=[];selected=null;gameView()})}function fullView(){base('Mobile Tavli',`${back()}<h2>${tr('Available on the App Store','Διαθέσιμο στο App Store')}</h2><p>${tr('Five game types: Tavli, Portes, Plakoto, Fevga and Assodyo. Seven boards, eight checker colors, Game Center online play, statistics and saved games. For iPhone and iPad.','Πέντε παιχνίδια: Τάβλι, Πόρτες, Πλακωτό, Φεύγα και Ασσόδυο. Επτά ταμπλό, οκτώ χρώματα, online μέσω Game Center, στατιστικά και αποθηκεύσεις. Για iPhone και iPad.')}</p><div class="row"><a class="donate-link" href="https://apps.apple.com/us/app/mobile-tavli/id6845922684" target="_blank" rel="noopener noreferrer">${tr('Download on the App Store','Λήψη από το App Store')}</a></div>`)}function settingsView(){base(title(),`${back()}<h2>${tr('Settings / How to','Ρυθμίσεις / Πώς παίζεται')}</h2><div class="row">${btn('sound',tr('Sound ','Ήχος ')+(sound?'On':'Off'))}${btn('lang','Language: '+lang.toUpperCase())}${btn('theme','Theme: '+theme)}${btn('donate',tr('Donate','Δωρεά'))}</div><h2>Credits</h2><p>Created by <a href="https://ckmyapps.substack.com" target="_blank" rel="noopener">Christos A. Kazantzoglou</a> – CKMyApps</p><h2>${tr("How to Play","Πώς παίζεται")}</h2><p>${tr("The goal is to move all 15 checkers into your home board and bear them off before your opponent. White and black move in opposite directions.","Στόχος είναι να φέρεις και τα 15 πούλια σου στην περιοχή μαζέματος και να τα μαζέψεις πριν από τον αντίπαλο. Τα λευκά και τα μαύρα κινούνται σε αντίθετες κατευθύνσεις.")}</p><ol>${[["Choose New Game and play against the computer or a friend. For an online match, create or join a room.","Επίλεξε Νέο παιχνίδι και παίξε με τον υπολογιστή ή έναν φίλο. Για online παιχνίδι, δημιούργησε ή μπες σε δωμάτιο."],["Tap Roll Dice. At the start, each player rolls one die; the higher roll determines who moves first, using both dice.","Πάτησε Ζάρια. Στην αρχή κάθε παίκτης ρίχνει ένα ζάρι. Όποιος φέρει το μεγαλύτερο παίζει πρώτος, χρησιμοποιώντας και τα δύο ζάρια."],["Click or tap one of your checkers, then a highlighted destination. Each die is a separate move; doubles give four moves.","Πάτησε ένα δικό σου πούλι και μετά μία φωτισμένη θέση προορισμού. Κάθε ζάρι αντιστοιχεί σε ξεχωριστή κίνηση. Οι διπλές δίνουν τέσσερις κινήσεις."],["A point with two or more opposing checkers is blocked. Landing on a single opposing checker sends it to the bar. If you have checkers on the bar, select the bar and re-enter them before moving other checkers.","Μια θέση με δύο ή περισσότερα αντίπαλα πούλια είναι κλειστή. Αν πατήσεις σε μονό αντίπαλο πούλι, το στέλνεις στη μπάρα. Αν έχεις πούλια στη μπάρα, επίλεξέ τη και ξαναβάλε τα στο ταμπλό πριν κινήσεις άλλα πούλια."],["Use as many dice as legally possible. If only one of two different dice can be played, use the higher one when possible. Tap End Turn when no legal moves remain.","Παίξε όσες ζαριές επιτρέπουν οι κανόνες. Αν μπορείς να παίξεις μόνο ένα από δύο διαφορετικά ζάρια, χρησιμοποίησε το μεγαλύτερο εφόσον επιτρέπεται. Πάτησε Τέλος σειράς όταν δεν απομένει νόμιμη κίνηση."],["Once all your checkers are in your home board, select a checker and tap Bear off when permitted. The first player to remove all 15 wins.","Όταν όλα τα πούλια σου βρίσκονται στην περιοχή μαζέματος, επίλεξε ένα πούλι και πάτησε Μάζεμα όταν επιτρέπεται. Κερδίζει όποιος μαζέψει πρώτος και τα 15."],["Before rolling, an eligible player can offer to double the stakes in points. The opponent accepts or concedes the game at the previous value.","Πριν ρίξει τα ζάρια, ο παίκτης που δικαιούται μπορεί να προτείνει διπλασιασμό των πόντων. Ο αντίπαλος αποδέχεται ή παραχωρεί την παρτίδα στην προηγούμενη αξία."],["Use Undo to take back a local move before ending your turn, or Save Game to continue a local game later from Load Game.","Χρησιμοποίησε την Αναίρεση για να ακυρώσεις μια τοπική κίνηση πριν τελειώσεις τη σειρά σου ή την Αποθήκευση για να συνεχίσεις αργότερα από τη Φόρτωση παιχνιδιού."]].map(([en,el])=>`<li>${tr(en,el)}</li>`).join("")}</ol><p class="note">${tr('Install from your browser menu: Install app / Add to Home Screen / Add to Dock.','Εγκατάσταση από το μενού του browser: Προσθήκη στην αρχική οθόνη ή στο Dock.')}</p>`);bind('donate',donateView);bind('sound',()=>{sound=!sound;localStorage.setItem('tavli-sound',sound?'on':'off');settingsView()});bind('lang',()=>{lang=lang==='en'?'el':'en';localStorage.setItem('tavli-lang',lang);settingsView()});bind('theme',()=>{theme=theme==='dark'?'light':'dark';localStorage.setItem('tavli-theme',theme);settingsView()})}function loadView(save=false){screen='slots';base(title(),`${back()}<h2>${save?tr('Save Game','Αποθήκευση'):tr('Load Game','Φόρτωση')}</h2><div class="slots">${[1,2,3].map(i=>{let a=JSON.parse(localStorage.getItem('tavli-slot-'+i)||'null');return `<div class="slot">Slot ${i}<p>${a?new Date(a.date).toLocaleString():tr('No saved game','Κενή θέση')}</p>${btn('slot'+i,save?tr('Save','Αποθήκευση'):tr('Load','Φόρτωση'))}${a&&!save?btn('del'+i,tr('Delete','Διαγραφή')):''}</div>`}).join('')}</div>`);for(let i of [1,2,3]){bind('slot'+i,()=>{let k='tavli-slot-'+i;if(save){if(localStorage.getItem(k)&&!confirm(tr('Overwrite?','Αντικατάσταση;')))return;localStorage.setItem(k,JSON.stringify({s,mode,date:Date.now()}));gameView()}else{let a=JSON.parse(localStorage.getItem(k)||'null');if(a){s=a.s;mode=a.mode;selected=null;undo=[];gameView()}}});bind('del'+i,()=>{if(confirm(tr('Delete save?','Διαγραφή;'))){localStorage.removeItem('tavli-slot-'+i);loadView()}})}}
function beep(){if(!sound)return;try{let c=new (window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.frequency.value=330;g.gain.setValueAtTime(.06,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.12);o.connect(g).connect(c.destination);o.start();o.stop(c.currentTime+.13);o.onended=()=>c.close()}catch{}}
function board(){let moves=legal(s),dest=moves.filter(m=>m.from===selected).map(m=>m.to),src=moves.map(m=>m.from);let out='<svg class="board" viewBox="0 0 720 440" role="group" aria-label="Backgammon board"><rect width="720" height="440" fill="#f5f5f5"/><rect x="347" width="26" height="440" fill="#555"/>';for(let i=0;i<24;i++){let top=i>=12,col=top?i-12:11-i,x=12+col*55+(col>=6?26:0),y=top?10:430,tip=top?190:250;out+=`<g data-point="${i}" tabindex="0" role="button" aria-label="Point ${i+1}"><rect x="${x}" y="${top?0:220}" width="55" height="220" fill="${dest.includes(i)?'#b2d3a4':selected===i?'#f1d786':src.includes(i)&&selected===null?'#e0e0e0':'transparent'}"/><path d="M${x} ${y}h55L${x+27.5} ${tip}Z" fill="${col%2?'#242424':'#fff'}" stroke="${dest.includes(i)?'#26933c':selected===i?'#c28b15':'#555'}" stroke-width="${dest.includes(i)||selected===i?4:1}"/>`;let n=s.b[i],count=Math.abs(n);for(let j=0;j<count;j++){let cy=top?35+j*Math.min(38,150/Math.max(1,count-1)):405-j*Math.min(38,150/Math.max(1,count-1));out+=`<circle cx="${x+27.5}" cy="${cy}" r="24" fill="${n>0?'#fff':'#151515'}" stroke="${n>0?'#777':'#aaa'}" stroke-width="2"/>`}out+='</g>'}out+=`<g data-point="24" tabindex="0" role="button" aria-label="Bar"><rect x="347" y="170" width="26" height="100" fill="${selected===24?'#c09843':'#555'}"/><text x="360" y="210" text-anchor="middle" fill="white">${s.bar[1]}</text><text x="360" y="245" text-anchor="middle" fill="white">${s.bar[0]}</text></g></svg>`;return out}
function can(){return !busy&&(mode==='online'?!roomUnavailable&&seat===(s.offer?1-s.turn:s.turn)&&room?.count===2:mode!=='ai'||(s.offer?1-s.turn:s.turn)===0)}function gameView(){screen='game';let ok=can(),moves=legal(s);base(title(),`<section class="game">${back()}<h2>${s.winner!==null?tr('Player ','Παίκτης ')+(s.winner+1)+tr(' wins · ',' κερδίζει · ')+score(s):tr('Player ','Παίκτης ')+(s.turn+1)+tr("'s turn",' — σειρά')}</h2><div class="status">${mode==='online'?`${tr('Room','Δωμάτιο')} ${room.code} · ${room.count}/2 · ${tr('You are P','Είσαι ο Π')}${seat+1} · `:''}${mode==='online'&&roomUnavailable?tr('Room unavailable. Return to Online to rejoin.','Το δωμάτιο δεν είναι διαθέσιμο. Μπες ξανά από το Online.'):mode==='online'&&room.count<2?tr('Waiting for the second player.','Περιμένουμε τον δεύτερο παίκτη.'):mode==='online'&&s.winner===null&&seat!==(s.offer?1-s.turn:s.turn)?tr('Opponent’s turn.','Σειρά του αντιπάλου.'):s.offer?tr('Double offered','Πρόταση διπλασιασμού'):s.winner!==null?'':!s.rolled?tr('Roll dice to begin.','Ρίξε τα ζάρια.'):moves.length?tr('Select a checker, then a highlighted point.','Επίλεξε πούλι και φωτισμένη θέση.'):tr('End turn.','Τέλος σειράς.')}</div>${mode==='online'?`<div class="row"><input id="invite" readonly aria-label="${tr('Invite link','Σύνδεσμος πρόσκλησης')}">${btn('copy',tr('Copy Invite','Αντιγραφή πρόσκλησης'))}</div>`:''}${board()}<div class="row"><span>${tr('Off','Μαζεμένα')}: ${s.off.join(' / ')}</span><span class="dice">${s.dice.map(d=>'⚀⚁⚂⚃⚄⚅'[d-1]).join(' ')}</span><span>×${s.cube}</span></div><div class="row">${btn('roll',tr('Roll Dice','Ζάρια'))}${btn('end',tr('End Turn','Τέλος σειράς'))}${btn('off',tr('Bear off','Μάζεμα'))}${btn('double',tr('Double','Διπλασιασμός'))}${s.offer?btn('accept',tr('Accept','Αποδοχή'))+btn('decline',tr('Decline','Άρνηση')):''}${mode!=='online'?btn('undo',tr('Undo','Αναίρεση'))+btn('save',tr('Save Game','Αποθήκευση')):''}</div><p id="error" role="status"></p></section>`);if(mode==='online'){
  const link=new URL(location.href);link.searchParams.set('room',room.code);
  $('invite').value=link.href;
  bind('copy',async()=>{const box=$('invite');try{await navigator.clipboard.writeText(box.value);if($('invite')===box)$('error').textContent=tr('Invite copied.','Η πρόσκληση αντιγράφηκε.');}catch{box.select();if($('invite')===box)$('error').textContent=tr('Select and copy the link.','Επίλεξε και αντέγραψε τον σύνδεσμο.');}});
}let active=ok&&s.winner===null;for(let [id,enabled] of Object.entries({roll:active&&!s.rolled&&!s.offer,end:active&&s.rolled&&!moves.length&&!s.offer,off:active&&moves.some(m=>m.from===selected&&m.to===25),double:active&&!s.opening&&!s.rolled&&!s.offer&&(s.owner===null||s.owner===s.turn),undo:active&&undo.length&&!s.offer,accept:active&&s.offer,decline:active&&s.offer}))if($(id))$(id).disabled=!enabled;for(let id of ['roll','end','double','accept','decline'])bind(id,()=>perform({type:id}));bind('off',()=>choose(25));bind('undo',()=>{s=undo.pop();selected=null;gameView()});bind('save',()=>loadView(true));document.querySelectorAll('[data-point]').forEach(e=>{e.onclick=()=>choose(+e.dataset.point);e.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();choose(+e.dataset.point)}}});if(mode==='ai'&&s.winner===null&&!can()&&!busy){let v=epoch;busy=true;setTimeout(()=>{if(v!==epoch||screen!=='game'){busy=false;return}busy=false;let m=legal(s);perform(s.offer?{type:'accept'}:!s.rolled?{type:'roll'}:m.length?{type:'move',...m.sort((a,b)=>(b.to===25?20:b.d)-(a.to===25?20:a.d))[0]}:{type:'end'},true)},550)}}
function choose(i){if(!can())return;let m=legal(s).filter(m=>m.from===selected&&m.to===i);if(m.length){perform({type:'move',...m[0]});return}selected=legal(s).some(m=>m.from===i)?i:null;gameView()}
async function perform(a,ai=false){
  if(!ai&&!can())return;
  const v=epoch;
  try{
    if(mode==='online'){
      busy=true;gameView();
      const next=await req('/'+room.code+'/action','POST',a);
      if(v!==epoch)return;
      room=next;s=next.state;busy=false;failures=0;nextPoll=0;
    }else{
      const old=s;s=act(s,a);
      if(a.type==='move'&&!ai)undo.push(old);else if(a.type!=='move')undo=[];
    }
    selected=null;beep();gameView();
  }catch(e){
    if(v!==epoch)return;
    busy=false;
    if(mode==='online'){
      nextPoll=0;
      if(['not_found','unauthorized'].includes(e.code))roomUnavailable=true;
      gameView();
    }
    if($('error'))$('error').textContent=mode==='online'?e.message:tr('This move is not allowed.','Αυτή η κίνηση δεν επιτρέπεται.');
  }
}
const onlineErrors={
  not_found:['Room not found or expired.','Το δωμάτιο δεν βρέθηκε ή έχει λήξει.'],
  room_full:['Room is full.','Το δωμάτιο είναι γεμάτο.'],
  unauthorized:['Rejoin the room with your invitation.','Μπες ξανά από την πρόσκλησή σου.'],
  stale:['The board changed. Wait for it to update.','Το ταμπλό άλλαξε. Περίμενε να ενημερωθεί.'],
  waiting:['Waiting for the second player.','Περιμένουμε τον δεύτερο παίκτη.'],
  not_your_turn:['It is not your turn.','Δεν είναι η σειρά σου.'],
  illegal:['This move is not allowed.','Αυτή η κίνηση δεν επιτρέπεται.'],
  try_again:['Room service is busy. Try again.','Η υπηρεσία δωματίων δεν απαντά. Δοκίμασε ξανά.'],
  origin_denied:['This site is not authorized by the room service.','Η σελίδα δεν έχει εξουσιοδότηση από την υπηρεσία δωματίων.']
};
async function req(path,method='GET',data,seatToken=token){
  const fallback=tr('Could not connect. Check your connection and try again.','Δεν έγινε σύνδεση. Έλεγξε το ίντερνετ και δοκίμασε ξανά.');
  if(!API)throw Error(tr('Online server not configured.','Ο online server δεν έχει ρυθμιστεί.'));
  const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),12000);
  try{
    let r,j;
    try{
      r=await fetch(API+'/api/room'+path,{method,cache:'no-store',signal:controller.signal,headers:{
        ...(data?{'Content-Type':'application/json'}:{}),...(seatToken?{Authorization:'Bearer '+seatToken}:{}),
        ...(room&&data?{'X-Revision':String(room.revision)}:{})
      },...(data?{body:JSON.stringify(data)}:{})});
      j=await r.json();
    }catch{throw Error(fallback);}
    if(!r.ok){const code=roomErrorCode(j?.error,r.status);const error=Error(tr(...onlineErrors[code]));error.code=code;throw error;}
    const expected=path.split('/')[1]||null;
    if(!parseRoom(j,expected))throw Error(fallback);
    return j;
  }finally{clearTimeout(timeout);}
}
function onlineView(){
  cameFromOnline=true;screen='online';
  base(tr('Tavli Online','Τάβλι Online'),`${back()}<div class="row">${btn('create',tr('Create Room','Δημιουργία δωματίου'))}</div><form id="joinForm" class="row"><label for="code">${tr('Room code','Κωδικός δωματίου')}</label><input id="code" maxlength="12" autocomplete="off" spellcheck="false" autocapitalize="characters">${btn('join',tr('Join Room','Είσοδος'))}</form><p id="error" role="status"></p>`);
  $('code').value=new URL(location.href).searchParams.get('room')||'';
  bind('create',()=>enter(''));
  $('joinForm').onsubmit=(event)=>{event.preventDefault();const c=$('code').value.trim().toUpperCase();if(!/^[A-F0-9]{12}$/.test(c)){$('error').textContent=tr('Enter the 12-character room code.','Βάλε τον κωδικό δωματίου με τους 12 χαρακτήρες.');return}enter('/'+c+'/join',c)};
}
async function enter(path,c){
  if(busy)return;
  busy=true;const v=epoch;
  $('create').disabled=true;$('join').disabled=true;$('error').textContent=tr('Connecting…','Σύνδεση…');
  let stored=null;
  try{if(c)stored=localStorage.getItem('tavli-room-'+c)}catch{}
  try{
    const r=await req(path,'POST',undefined,stored);
    if(v!==epoch)return;
    token=r.token||stored;
    if(typeof token!=='string'||!token)throw Error(tr('Could not restore your seat.','Δεν ήταν δυνατή η επαναφορά της θέσης σου.'));
    try{localStorage.setItem('tavli-room-'+r.code,token)}catch{}
    room=r;seat=r.seat;s=r.state;mode='online';undo=[];selected=null;busy=false;roomUnavailable=false;failures=0;nextPoll=0;
    const link=new URL(location.href);link.searchParams.set('room',room.code);history.replaceState(null,'',link);
    gameView();
  }catch(e){
    if(v!==epoch)return;
    busy=false;$('create').disabled=false;$('join').disabled=false;
    if(c&&stored&&['unauthorized','not_found'].includes(e.code))try{localStorage.removeItem('tavli-room-'+c)}catch{}
    $('error').textContent=e.message;
  }
}
setInterval(async()=>{
  if(screen!=='game'||mode!=='online'||busy||!room||document.hidden||s.winner!==null||roomUnavailable||pollingEpoch===epoch||Date.now()<nextPoll)return;
  const v=epoch;pollingEpoch=v;
  try{
    const r=await req('/'+room.code);
    if(v!==epoch)return;
    if(!busy&&r.revision>room.revision){room=r;s=r.state;selected=null;gameView();}
    else if(!busy&&$('error')?.dataset.pollError){$('error').textContent='';delete $('error').dataset.pollError;}
    failures=0;nextPoll=Date.now()+pollDelay(0,room);
  }catch(e){
    if(v!==epoch)return;
    failures++;nextPoll=Date.now()+pollDelay(failures,room);
    if(!busy&&['not_found','unauthorized'].includes(e.code)){roomUnavailable=true;gameView();}
    if(!busy&&$('error')){$('error').textContent=e.message;$('error').dataset.pollError='yes';}
  }finally{if(pollingEpoch===v)pollingEpoch=null;}
},1500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)nextPoll=0;});
window.addEventListener('online',()=>{nextPoll=0;});
menuView();if(new URL(location.href).searchParams.has('room'))onlineView();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

function donateView(){base(tr('Donate','Δωρεά'),`<div class="row">${btn('donate-back',tr('Back to Settings','Πίσω στις ρυθμίσεις'))}</div><p>${tr('Support CK My Apps','Υποστηρίξτε το CK My Apps')}</p><a class="donate-link" href="https://ckmyapps.substack.com/p/support-ck-my-apps" target="_blank" rel="noopener noreferrer">${tr('Support CK My Apps','Υποστήριξη CK My Apps')}</a><p>${tr('Scan the QR code to open the support page.','Σαρώστε τον κωδικό QR για να ανοίξετε τη σελίδα υποστήριξης.')}</p><img class="donate-qr" src="assets/donate-qr.png" alt="Support CK My Apps QR code">`);bind('donate-back',settingsView)}
