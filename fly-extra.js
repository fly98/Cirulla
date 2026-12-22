/* FlyGames — funzioni comuni a tutti i giochi: impostazioni, avviso del turno,
   schermo acceso, inviti, stanze private, partite in sospeso, rivincita,
   ultima presa, storico per avversario, sezione "Riprendi", esporta/importa.
   Va caricato DOPO lo script del gioco: ne estende le funzioni globali. */
(function(){
'use strict';

const PAGINA = (location.pathname.split('/').pop() || 'index.html').replace('.html','') || 'index';
const CARTE = ['cirulla','scopa','briscola','tressette'];
const MODULO = CARTE.includes(PAGINA) || PAGINA==='yacht';   // i cinque giochi con la stessa ossatura
const NOMI = {cirulla:'Cirulla', scopa:'Scopa', briscola:'Briscola', tressette:'Tressette', yacht:'Yacht', burraco:'Burraco'};
const ICONE = {cirulla:'🎴', scopa:'🧹', briscola:'🎺', tressette:'🃏', yacht:'🎲', burraco:'♦️'};
const SETTE_GIORNI = 7*24*3600*1000;

const leggi = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(k)); return v==null ? d : v; }catch(e){ return d; } };
const scrivi = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
const testo = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const el = id => document.getElementById(id);
/* MP, ST ecc. sono `let` globali del gioco: si leggono per nome, non da window */
const mp = () => { try{ return MP; }catch(e){ return null; } };
const st = () => { try{ return ST; }catch(e){ return null; } };
const avvolgi = (nome, fn) => { const o = window[nome]; if(typeof o==='function') window[nome] = function(...a){ return fn.call(this, o, ...a); }; };

/* ============ IMPOSTAZIONI ============ */
let IMP = Object.assign({suoni:true, vel:1, testo:0}, leggi('fly_imp', {}));
function applicaImp(){
  window.FLY_VEL = IMP.vel;
  document.documentElement.classList.toggle('fx-testo-g', !!IMP.testo);
}
applicaImp();
if(window.Element && Element.prototype.animate){
  const orig = Element.prototype.animate;
  Element.prototype.animate = function(k, o){
    const f = window.FLY_VEL || 1;
    if(typeof o==='number') o = o*f;
    else if(o) o = Object.assign({}, o, {duration:(o.duration||0)*f, delay:(o.delay||0)*f});
    return orig.call(this, k, o);
  };
}

/* ============ SUONO, AVVISO DEL TURNO, SCHERMO ACCESO ============ */
let audio = null;
function sblocca(){
  try{
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if(audio.state==='suspended') audio.resume();
  }catch(e){}
}
addEventListener('pointerdown', sblocca, {passive:true});
function suono(){
  if(!IMP.suoni || !audio) return;
  try{
    const t = audio.currentTime;
    [[660,0],[880,.16]].forEach(([f,d])=>{
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(.0001, t+d); g.gain.exponentialRampToValueAtTime(.22, t+d+.02);
      g.gain.exponentialRampToValueAtTime(.0001, t+d+.3);
      o.connect(g).connect(audio.destination); o.start(t+d); o.stop(t+d+.32);
    });
  }catch(e){}
}
function avviso(t){
  let a = el('fxAvviso');
  if(!a){ a = document.createElement('div'); a.id = 'fxAvviso'; document.body.appendChild(a); }
  a.textContent = t; a.classList.remove('on'); void a.offsetWidth; a.classList.add('on');
}
function miTocca(){
  const m = mp(), s = st();
  if(!m || !s) return false;
  if(PAGINA==='burraco') return !s.finita && !!s.mani && s.turno===m.posto;
  if(s.fine) return false;
  if(PAGINA==='yacht') return s.turno==='tu';
  return !!s.d && s.d.turno==='tu';
}
const titolo = document.title;
let toccava = false, blocco = null, chiedo = false;
function schermoAcceso(){
  const voglio = !!mp() && !document.hidden;
  if(voglio && !blocco && !chiedo && navigator.wakeLock){
    chiedo = true;
    navigator.wakeLock.request('screen').then(b=>{ blocco = b; b.addEventListener('release', ()=>{ blocco = null; }); })
      .catch(()=>{}).finally(()=>{ chiedo = false; });
  }else if(!voglio && blocco){ blocco.release().catch(()=>{}); blocco = null; }
}

/* ============ ULTIMA PRESA ============ */
let viste = null, ultima = null;
function seguiPrese(){
  const s = st();
  if(!s || !s.d || !s.d.prese){ viste = null; return; }
  const ora = {tu:s.d.prese.tu.slice(), cpu:s.d.prese.cpu.slice()};
  const ids = l => new Set(l.map(c=>c.id));
  if(viste){
    const tot = x => x.tu.length + x.cpu.length;
    if(tot(ora) < tot(viste)) ultima = null;                 // nuova smazzata
    else for(const p of ['tu','cpu']){
      const gia = ids(viste[p]);
      const nuove = ora[p].filter(c=>!gia.has(c.id));
      if(nuove.length && nuove.length<=12) ultima = {chi:p, carte:nuove};
    }
  }
  viste = ora;
}
function mostraUltima(){
  if(!ultima){ apriModal('<h2>Ultima presa</h2><p>In questa smazzata non c\'è ancora nessuna presa.</p><button class="btn btn-big" onclick="chiudiFx()">Chiudi</button>'); return; }
  const chi = ultima.chi==='tu' ? 'L\'hai presa tu' : 'L\'ha presa ' + testo(mp() ? (mp().nomeAvversario||'l\'avversario') : 'la CPU');
  apriModal(`<h2>Ultima presa</h2><p style="margin-bottom:10px">${chi}</p><div class="fx-carte"></div><button class="btn btn-big" onclick="chiudiFx()">Chiudi</button>`);
  const box = document.querySelector('#modalBody .fx-carte');
  ultima.carte.forEach(c => { const x = cartaEl(c); x.style.cursor = 'default'; box.appendChild(x); });
}
window.chiudiFx = () => el('overlay') && el('overlay').classList.remove('on');

setInterval(()=>{
  const t = miTocca();
  if(t && !toccava){ suono(); avviso('Tocca a te'); try{ navigator.vibrate && navigator.vibrate([90,60,90]); }catch(e){} }
  toccava = t;
  const tit = t ? '● Tocca a te' : titolo;
  if(document.title!==tit) document.title = tit;
  schermoAcceso();
  if(CARTE.includes(PAGINA)) seguiPrese();
}, 400);

/* ============ FINESTRA IMPOSTAZIONI ============ */
function finestra(html){
  if(PAGINA==='burraco') modale(html);
  else if(MODULO) apriModal(html);
  else {
    let v = el('fxVelo');
    if(!v){ v = document.createElement('div'); v.id='fxVelo'; v.innerHTML='<div id="fxCassa"></div>'; document.body.appendChild(v);
      v.onclick = e => { if(e.target===v) v.classList.remove('on'); }; }
    el('fxCassa').innerHTML = html; v.classList.add('on');
  }
}
function chiudiFinestra(){
  if(PAGINA==='burraco') chiudiModale();
  else if(MODULO) chiudiFx();
  else el('fxVelo').classList.remove('on');
}
function impostazioni(){
  const fila = (nome, chiave, voci) => `<div class="fx-et">${nome}</div><div class="fx-fila">` +
    voci.map(([v,t]) => `<button type="button" class="fx-b${IMP[chiave]===v?' on':''}" data-k="${chiave}" data-v="${v}">${t}</button>`).join('') + '</div>';
  finestra('<h2>Impostazioni</h2>' +
    fila('Suoni', 'suoni', [[true,'Accesi'],[false,'Spenti']]) +
    fila('Animazioni', 'vel', [[1.5,'Calme'],[1,'Normali'],[0.55,'Veloci']]) +
    fila('Testo', 'testo', [[0,'Normale'],[1,'Grande']]) +
    '<p class="fx-nota">Valgono per tutti i giochi.</p>' +
    (PAGINA==='index' ? '<div class="fx-et">Partite e storico</div><div class="fx-fila"><button type="button" class="fx-b" data-a="esp">Esporta dati</button><button type="button" class="fx-b" data-a="imp">Importa dati</button></div>' : '') +
    '<button type="button" class="btn btn-big fx-b fx-ok">Chiudi</button>');
  const box = document.querySelector('#fxCassa, #modalBody, #modalBox');
  (PAGINA==='index'||PAGINA==='segnapunti' ? el('fxCassa') : box).querySelectorAll('button').forEach(b => b.onclick = e => {
    e.stopPropagation();
    if(b.dataset.a) return (b.dataset.a==='esp' ? esporta : importa)();
    if(!b.dataset.k) return chiudiFinestra();
    const v = b.dataset.v;
    IMP[b.dataset.k] = v==='true' ? true : v==='false' ? false : Number(v);
    scrivi('fly_imp', IMP); applicaImp(); sblocca();
    if(b.dataset.k==='suoni') suono();
    impostazioni();
  });
}
window.flyImpostazioni = impostazioni;

/* ============ PARTITE ONLINE IN SOSPESO ============ */
const chiaveElenco = g => g + '_mp_elenco';
function elenco(g){
  let l = leggi(chiaveElenco(g), []).filter(s => s && s.code && Date.now()-s.quando < SETTE_GIORNI);
  const u = leggi(g+'_mp_session', null);       // partita salvata con la versione precedente
  if(u && u.code && Date.now()-u.quando < SETTE_GIORNI && !l.some(s=>s.code===u.code)) l.push(u);
  return l.sort((a,b)=>b.quando-a.quando);
}
function scordaStanza(g, code){
  scrivi(chiaveElenco(g), elenco(g).filter(s=>s.code!==code));
  const u = leggi(g+'_mp_session', null);
  if(u && u.code===code) localStorage.removeItem(g+'_mp_session');
}

/* ============ INVITO ============ */
async function invita(){
  const m = mp(); if(!m) return;
  const url = location.origin + location.pathname + '?invito=' + m.code;
  const t = `Giochiamo a ${NOMI[PAGINA]}? Stanza ${m.code}`;
  try{
    if(navigator.share) await navigator.share({title:'FlyGames', text:t, url});
    else { await navigator.clipboard.writeText(t + ' ' + url); avviso('Invito copiato'); }
  }catch(e){
    if(e && e.name!=='AbortError'){ try{ await navigator.clipboard.writeText(t+' '+url); avviso('Invito copiato'); }catch(x){ prompt('Copia il link di invito', url); } }
  }
}
window.flyInvita = invita;
let privataInAttesa = false;
const vuolePrivata = () => leggi('fly_privata', false) === true;
function spuntaPrivata(dopo){
  const l = document.createElement('label'); l.className = 'fx-privata';
  l.innerHTML = `<input type="checkbox"${vuolePrivata()?' checked':''}> <span>Privata: non compare nell'elenco, si entra solo con il mio invito</span>`;
  l.querySelector('input').onchange = e => scrivi('fly_privata', e.target.checked);
  dopo.after(l);
}
function rendiPrivata(code){
  fetch('https://fly-mp.f-castiglioni.workers.dev/close?code=' + code).catch(()=>{});
}

/* ============ PARAMETRI NELL'INDIRIZZO (invito, riprendi) ============ */
function chiediNomeEPoi(code, entra){
  finestra(`<h2>${NOMI[PAGINA]} — sei invitato</h2><p style="margin-bottom:10px">Stanza <b>${testo(code)}</b></p>` +
    `<input id="fxNome" maxlength="20" placeholder="Il tuo nome" value="${testo(leggi_nome())}" class="fx-input">` +
    '<button type="button" class="btn btn-big" id="fxEntra">Entra a giocare</button>');
  el('fxEntra').onclick = () => {
    const n = el('fxNome').value.trim();
    if(n) try{ localStorage.setItem('fly_nome', n.slice(0,20)); }catch(e){}
    chiudiFinestra(); entra();
  };
}
function leggi_nome(){ try{ return localStorage.getItem('fly_nome') || ''; }catch(e){ return ''; } }
function daIndirizzo(){
  const q = new URLSearchParams(location.search);
  const pulito = s => (s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
  const inv = pulito(q.get('invito')), stanza = pulito(q.get('stanza'));
  const ruolo = q.get('ruolo')==='host' ? 'host' : 'guest';
  const cpu = q.get('cpu'), partita = q.get('partita');
  if(!inv && !stanza && !cpu && !partita) return;
  history.replaceState(null, '', location.pathname);
  if(PAGINA==='burraco'){
    if(inv) chiediNomeEPoi(inv, ()=> mpConnetti(inv,'guest'));
    else if(partita) riprendiPartita(partita);
    return;
  }
  if(inv) chiediNomeEPoi(inv, ()=> mpConnetti(inv,'guest'));
  else if(stanza){
    chiudiFx(); mpConnetti(stanza, ruolo);
    const s = elenco(PAGINA).find(x=>x.code===stanza);
    if(s && s.avv) mp().nomeAvversario = s.avv;
  }else if(cpu){
    const s = caricaSalvataggio();
    if(s) riprendiPartita(s);
  }
}

/* ============ GIOCHI DI CARTE E YACHT ============ */
function modulo(){
  const HIST = PAGINA+'_storico_v1', SAVE = PAGINA+'_save_v1';

  // la finestra si chiude toccando fuori solo se ha un "Chiudi": punteggi e scelte restano lì
  el('overlay').onclick = e => {
    if(e.target.id!=='overlay') return;
    if([...el('modalBody').querySelectorAll('button')].some(b=>/^\s*chiudi\s*$/i.test(b.textContent))) chiudiFx();
  };

  /* sessioni online */
  avvolgi('mpSalvaSessione', function(orig){
    orig();
    const m = mp(); if(!m) return;
    scrivi(chiaveElenco(PAGINA), [{code:m.code, role:m.role, avv:m.nomeAvversario||null, quando:Date.now()}]
      .concat(elenco(PAGINA).filter(s=>s.code!==m.code)).slice(0,12));
  });
  avvolgi('mpCancellaSessione', function(orig){
    const m = mp();
    if(m) scordaStanza(PAGINA, m.code);
    orig();
  });
  window.mpSessione = () => elenco(PAGINA)[0] || null;

  avvolgi('mpApriLobby', function(orig){
    orig();
    const crea = el('btnMpCrea'); if(!crea) return;
    spuntaPrivata(crea);
    crea.addEventListener('click', ()=>{ privataInAttesa = vuolePrivata(); });
    const vecchia = el('btnMpRiprendi');
    const lista = elenco(PAGINA);
    if(vecchia && lista.length){
      const box = vecchia.closest('div[style*="border"]');
      box.innerHTML = `<div class="fx-et">${lista.length>1?'Partite':'Partita'} in sospeso</div>` + lista.map((s,i)=>
        `<div class="fx-riga"><button type="button" class="btn btn-big" data-i="${i}">▶︎ ${s.avv?'Con '+testo(s.avv):'Riprendi'} <small>${testo(s.code)} · ${quando(s.quando)}</small></button>` +
        `<button type="button" class="btn ghost" data-x="${i}" title="Elimina">✕</button></div>`).join('');
      box.querySelectorAll('[data-i]').forEach(b => b.onclick = ()=>{
        const s = lista[+b.dataset.i];
        mpStopPoll(); mpConnetti(s.code, s.role);
        if(s.avv) mp().nomeAvversario = s.avv;
      });
      box.querySelectorAll('[data-x]').forEach(b => b.onclick = ()=>{
        const s = lista[+b.dataset.x];
        if(!confirm(`Eliminare la partita sospesa ${s.avv?'con '+s.avv+' ':''}(${s.code})?\nNon potrai più riprenderla.`)) return;
        scordaStanza(PAGINA, s.code);
        if(s.role==='host') rendiPrivata(s.code);
        mpStopPoll(); mpApriLobby();
      });
    }
  });

  avvolgi('mpConnetti', function(orig, code, role){
    orig(code, role);
    if(role==='host' && privataInAttesa){ privataInAttesa = false; rendiPrivata(code); mp().privata = true; }
    const att = el('mpAttesa'); if(!att) return;
    if(role==='host') att.textContent = 'Manda l\'invito, oppure detta il codice, e aspetta che entri.';
    const riga = document.createElement('div'); riga.className = 'fx-azioni';
    riga.innerHTML = (role==='host' ? '<button type="button" class="btn" data-a="invita">📲 Invita</button>' : '') +
      '<button type="button" class="btn ghost" data-a="pausa">⏸ Torno dopo</button>';
    att.after(riga);
    collega(riga);
  });

  function pausa(){
    const m = mp(); if(!m) return;
    try{ mpSalvaSessione(); }catch(e){}
    MP = null;
    try{ m.ws && m.ws.close(); }catch(e){}
    ST = null;
    chiudiFx(); avvio();
  }
  function collega(box){
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = ()=>({
      invita, pausa, presa:mostraUltima, imp:impostazioni, online:()=>mpApriLobby()
    })[b.dataset.a]());
  }

  /* fine partita online: rivincita */
  function rivincita(){
    const m = mp(); if(!m) return;
    if(m.role==='host'){
      m.fineViste = {}; chiudiFx(); nuovaPartita(); mpSalvaSessione(); mpInviaStato();
    }else{
      mpInvia({t:'rivincita'});
      const b = el('fxRivincita'); if(b){ b.disabled = true; b.textContent = 'Richiesta inviata…'; }
    }
  }
  function offriRivincita(){
    const m = mp(), s = st();
    if(!m || !s || !s.fine || el('fxRivincita')) return;
    const bottoni = [...el('modalBody').querySelectorAll('button')];
    const ult = bottoni[bottoni.length-1]; if(!ult) return;
    const box = document.createElement('div'); box.className = 'fx-azioni';
    box.innerHTML = '<button type="button" class="btn" id="fxRivincita">🔁 Rivincita</button><button type="button" class="btn ghost" id="fxBasta">Basta così</button>';
    ult.replaceWith(box);
    el('fxRivincita').onclick = rivincita;
    el('fxBasta').onclick = chiudiFx;
  }
  const fine = PAGINA==='yacht' ? 'fineGioco' : 'fineSmazzata';
  avvolgi(fine, function(orig, ...a){ const r = orig(...a); offriRivincita(); return r; });

  avvolgi('mpMsg', function(orig, msg){
    const m = mp();
    if(msg && msg.t==='rivincita'){
      if(m && m.role==='host' && st() && st().fine){
        apriModal(`<h2>Rivincita?</h2><p style="margin-bottom:12px">${testo(m.nomeAvversario||'L\'avversario')} vuole giocare ancora.</p>` +
          '<div class="fx-azioni"><button type="button" class="btn" id="fxSi">Accetta</button><button type="button" class="btn ghost" id="fxNo">Non ora</button></div>');
        el('fxSi').onclick = rivincita; el('fxNo').onclick = chiudiFx;
        suono();
      }
      return;
    }
    // il nome parte quando si apre il canale: chi era già dentro lo rimanda all'arrivo dell'altro
    if(m && msg.t==='presence' && msg.on && msg.who!==m.role) mpInvia({t:'nome', nome: mpNome() || (m.role==='host'?'Avversario':'Ospite')});
    // l'host ha ricominciato: il guest deve poter rivedere i conteggi da capo
    if(m && m.role==='guest' && msg.t==='state' && msg.state && !msg.state.fine && !msg.state.smazzate && !(msg.state.d && msg.state.d.contata)) m.fineViste = {};
    return orig(msg);
  });

  /* storico: avversario per nome, e il salvataggio contro la CPU non si tocca */
  avvolgi('registraStorico', function(orig, ...a){
    const m = mp();
    const salvato = m ? localStorage.getItem(SAVE) : null;
    const prima = leggi(HIST, []).length;
    orig(...a);
    if(m){
      if(salvato!=null) localStorage.setItem(SAVE, salvato);
      const h = leggi(HIST, []);
      if(h.length && (h.length>prima || h.length===50)){ h[0].online = true; h[0].avv = m.nomeAvversario || 'Avversario'; scrivi(HIST, h); }
    }
  });

  let filtro = 'tutte', tutteLeRighe = false;
  function storico(box){
    const h = leggi(HIST, []);
    const scelte = h.filter(r => filtro==='tutte' || (filtro==='cpu' ? !r.online : r.online));
    const vinte = scelte.filter(r=>r.vincitore==='tu').length, perse = scelte.filter(r=>r.vincitore==='cpu').length;
    const testa = {};
    h.filter(r=>r.online).forEach(r => { const x = testa[r.avv] = testa[r.avv] || [0,0]; if(r.vincitore==='tu') x[0]++; else if(r.vincitore==='cpu') x[1]++; });
    box.innerHTML =
      '<div class="fx-fila fx-filtri">' + [['tutte','Tutte'],['cpu','CPU'],['online','Online']].map(([k,t]) =>
        `<button type="button" class="fx-b${filtro===k?' on':''}" data-f="${k}">${t}</button>`).join('') + '</div>' +
      `<div class="fx-conta">Giocate <b>${scelte.length}</b> · Vinte <b class="oro">${vinte}</b> · Perse <b>${perse}</b></div>` +
      (filtro!=='cpu' ? Object.entries(testa).map(([n,[v,p]]) => `<div class="fx-testa">Tu <b class="oro">${v}</b> – <b>${p}</b> ${testo(n)}</div>`).join('') : '') +
      '<table><tr><th>Quando</th><th>Contro</th><th>Esito</th><th class="n">Punti</th></tr>' +
      (scelte.length ? scelte.slice(0,tutteLeRighe?30:5).map(r => `<tr><td>${quando(r.data)}</td><td>${r.online?testo(r.avv):'CPU'}</td><td>${r.vincitore==='tu'?'🏆':r.vincitore==='cpu'?'✗':'='}</td><td class="n">${r.tu}–${r.cpu}</td></tr>`).join('')
        : '<tr><td colspan="4">Nessuna partita conclusa.</td></tr>') + '</table>' +
      (scelte.length>5 ? `<button type="button" class="fx-b fx-altre">${tutteLeRighe?'Mostra solo le ultime':'Mostra tutte ('+Math.min(scelte.length,30)+')'}</button>` : '');
    const altre = box.querySelector('.fx-altre');
    if(altre) altre.onclick = e => { e.stopPropagation(); tutteLeRighe = !tutteLeRighe; storico(box); };
    box.querySelectorAll('[data-f]').forEach(b => b.onclick = e => { e.stopPropagation(); filtro = b.dataset.f; storico(box); });
  }

  avvolgi('apriMenu', function(orig){
    orig();
    const c = el('modalBody');
    const tab = [...c.querySelectorAll('table')].find(t => /Quando/.test(t.textContent));
    if(tab){
      const conta = tab.previousElementSibling;
      if(conta && /Giocate/.test(conta.textContent)) conta.remove();
      const box = document.createElement('div'); box.className = 'fx-storico';
      tab.replaceWith(box); storico(box);
    }
    const chiudi = [...c.querySelectorAll('button')].find(b=>/^\s*chiudi\s*$/i.test(b.textContent));
    let dove = chiudi; while(dove && dove.parentElement!==c) dove = dove.parentElement;
    const m = mp();
    const haOnline = [...c.querySelectorAll('button')].some(b=>/online/i.test(b.textContent) && !b.dataset.f);
    const azioni = document.createElement('div'); azioni.className = 'fx-azioni fx-griglia';
    azioni.innerHTML =
      (CARTE.includes(PAGINA) ? '<button type="button" class="btn ghost" data-a="presa">👀 Ultima presa</button>' : '') +
      '<button type="button" class="btn ghost" data-a="imp">⚙️ Impostazioni</button>' +
      (m ? '<button type="button" class="btn" data-a="invita">📲 Invita</button><button type="button" class="btn ghost" data-a="pausa">⏸ Torno dopo</button>' : '') +
      (!haOnline && !m ? '<button type="button" class="btn" data-a="online">🌐 Gioca online</button>' : '');
    if(dove) c.insertBefore(azioni, dove); else c.appendChild(azioni);
    collega(azioni);
    const casa = c.querySelector(':scope>a[href="index.html"]');
    if(casa && !c.querySelector('a[href="burraco.html"]')){
      const a = document.createElement('a'); a.href = 'burraco.html'; a.textContent = 'Vai a Burraco →';
      a.style.cssText = 'display:block;text-align:center;color:var(--oro);font-size:14px;text-decoration:none;padding:8px';
      casa.before(a);
    }
  });
  el('btnMenu').onclick = () => apriMenu();
}

/* ============ BURRACO ============ */
function burraco(){
  avvolgi('mpCrea', function(orig){ privataInAttesa = vuolePrivata(); return orig(); });
  avvolgi('mpConnetti', function(orig, code, ruolo){
    orig(code, ruolo);
    if(ruolo==='host' && privataInAttesa){ privataInAttesa = false; rendiPrivata(code); }
    const att = el('mpAttesa');
    if(att && ruolo==='host'){
      att.textContent = 'Manda l\'invito, oppure detta il codice, e aspetta che entri.';
      const b = document.createElement('button'); b.textContent = '📲 Invita'; b.onclick = invita; att.after(b);
    }
  });
  avvolgi('apriLobby', function(orig){
    orig();
    const b = document.querySelector('#modalBox button[onclick="mpCrea()"]');
    if(b) spuntaPrivata(b);
  });
  avvolgi('apriMenu', function(orig){
    orig();
    const c = el('modalBox');
    const chiudi = c.querySelector('button[onclick="chiudiModale()"]');
    const agg = document.createElement('div');
    agg.innerHTML = (mp() ? '<button type="button" data-a="invita">📲 Invita</button>' : '') +
      '<button type="button" class="g" data-a="imp">⚙️ Impostazioni</button>' +
      '<div class="fx-giochi">' + ['cirulla','scopa','briscola','tressette','yacht'].map(g=>`<a href="${g}.html">${NOMI[g]}</a>`).join('') + '<a href="index.html">🏠 Menu giochi</a></div>';
    [...agg.children].forEach(x => chiudi ? chiudi.before(x) : c.appendChild(x));
    c.querySelectorAll('[data-a]').forEach(b => b.onclick = ()=> b.dataset.a==='imp' ? impostazioni() : invita());
  });
}

/* ============ PAGINA INIZIALE ============ */
function quando(t){
  if(!t) return '';
  const d = new Date(t), p = n => String(n).padStart(2,'0');
  return `${p(d.getDate())}/${p(d.getMonth()+1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const DA_SALVARE = /^(fly_|burraco_|segnapunti)|_(storico_v1|save_v1|livello|mp_session|mp_elenco)$|^yacht_mp_stato$/;
function esporta(){
  const dati = {};
  for(let i=0;i<localStorage.length;i++){ const k = localStorage.key(i); if(DA_SALVARE.test(k)) dati[k] = localStorage.getItem(k); }
  const nome = 'flygames-' + new Date().toISOString().slice(0,10) + '.json';
  const file = new File([JSON.stringify({app:'flygames', quando:Date.now(), dati})], nome, {type:'application/json'});
  if(navigator.canShare && navigator.canShare({files:[file]})) { navigator.share({files:[file]}).catch(()=>{}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = nome; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}
function importa(){
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    try{
      const o = JSON.parse(await i.files[0].text());
      if(o.app!=='flygames' || !o.dati) throw 0;
      const n = Object.keys(o.dati).filter(k=>DA_SALVARE.test(k));
      if(!confirm(`Importare i dati del ${quando(o.quando)}?\nSostituiscono quelli di questo dispositivo con lo stesso nome.`)) return;
      n.forEach(k => localStorage.setItem(k, String(o.dati[k])));
      location.reload();
    }catch(e){ alert('Il file non è un salvataggio FlyGames.'); }
  };
  i.click();
}
function partiteAperte(){
  const l = [];
  ['cirulla','scopa','briscola','tressette','yacht'].forEach(g => {
    const s = leggi(g+'_save_v1', null);
    if(s && !s.fine) l.push({g, t:'Contro la CPU', sotto: s.tot ? `${s.tot.tu}–${s.tot.cpu}` : '', url:`${g}.html?cpu=1`,
      chiavi:[g+'_save_v1'], togli:()=>localStorage.removeItem(g+'_save_v1')});
    elenco(g).forEach(x => l.push({g, t:'Online' + (x.avv?' con '+x.avv:''), sotto:`${x.code} · ${quando(x.quando)}`, url:`${g}.html?stanza=${encodeURIComponent(x.code)}&ruolo=${x.role==='host'?'host':'guest'}`, quando:x.quando,
      chiavi:[g+'_mp_elenco', g+'_mp_session'], togli:()=>scordaStanza(g, x.code)}));
  });
  leggi('burraco_partite_v1', []).filter(p=>p && !p.finita && Date.now()-p.ultima < 2*SETTE_GIORNI).forEach(p => l.push({g:'burraco',
    t: p.ruolo==='cpu' ? 'Contro il computer' : p.ruolo==='locale' ? 'Qui in due' : 'Online' + (p.avversario?' con '+p.avversario:''),
    sotto:`${p.punti?p.punti[0]+'–'+p.punti[1]:''} · ${quando(p.ultima)}`, url:`burraco.html?partita=${encodeURIComponent(p.chiave)}`, quando:p.ultima,
    chiavi:['burraco_partite_v1', 'burraco_stato:'+p.chiave], togli:()=>{ scrivi('burraco_partite_v1', leggi('burraco_partite_v1', []).filter(x=>x && x.chiave!==p.chiave)); localStorage.removeItem('burraco_stato:'+p.chiave); }}));
  return l.sort((a,b)=>(b.quando||0)-(a.quando||0));
}
/* finestra "Riprendi": si scorre una riga verso sinistra per eliminarla */
function finestraRiprendi(annulla){
  const aperte = partiteAperte();
  const riga = (p,i) => `<div class="fx-sw" data-i="${i}"><button type="button" class="fx-del">Elimina</button><a href="${testo(p.url)}" draggable="false"><span class="i">${ICONE[p.g]}</span><span><b>${NOMI[p.g]}</b> · ${testo(p.t)}<small>${testo(p.sotto)}</small></span></a></div>`;
  finestra('<h2>Riprendi</h2><div class="fx-riprendi">' + (aperte.map(riga).join('') || '<p class="fx-nota">Nessuna partita in corso.</p>') + '</div>' +
    (annulla ? '<div class="fx-annulla"><span>Partita eliminata</span><button type="button">Annulla</button></div>' : (aperte.length ? '<p class="fx-nota fx-aiuto">Scorri una riga verso sinistra per eliminarla.</p>' : '')) +
    '<button type="button" class="btn btn-big fx-b fx-ok">Chiudi</button>');
  const cassa = el('fxCassa');
  cassa.querySelector('.fx-ok').onclick = chiudiFinestra;
  if(annulla) cassa.querySelector('.fx-annulla button').onclick = e => { e.stopPropagation(); annulla(); aggiornaHome(); finestraRiprendi(); };
  cassa.querySelectorAll('.fx-sw').forEach(sw => scorribile(sw, () => {
    const p = aperte[sw.dataset.i];
    const prima = p.chiavi.map(k => [k, localStorage.getItem(k)]);
    p.togli(); aggiornaHome();
    finestraRiprendi(() => prima.forEach(([k,v]) => v===null ? localStorage.removeItem(k) : localStorage.setItem(k,v)));
  }));
}
function scorribile(sw, elimina){
  const a = sw.querySelector('a'), APERTA = -92;
  let x0, y0, base = 0, dx = 0, verso = null, trascinata = false;
  const metti = (x, anima) => { a.style.transition = anima ? 'transform .2s' : 'none'; a.style.transform = `translateX(${x}px)`; sw.classList.toggle('scorre', x<0); };
  a.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; verso = null; trascinata = false; dx = base; });
  a.addEventListener('pointermove', e => {
    if(x0===undefined) return;
    const mx = e.clientX-x0, my = e.clientY-y0;
    if(!verso){
      if(Math.abs(mx)<8 && Math.abs(my)<8) return;
      verso = Math.abs(mx)>Math.abs(my) ? 'x' : 'y';
      if(verso==='x'){ try{ a.setPointerCapture(e.pointerId); }catch(err){} }
    }
    if(verso!=='x') return;
    trascinata = true; dx = Math.min(0, base+mx); metti(dx);
  });
  const fine = annullato => {
    if(x0===undefined) return; x0 = undefined;
    if(verso!=='x') return;
    if(!annullato && dx < -a.offsetWidth*0.45){ metti(-a.offsetWidth, true); setTimeout(elimina, 180); return; }
    base = dx < -45 ? APERTA : 0; metti(base, true);
  };
  a.addEventListener('pointerup', () => fine(false));
  a.addEventListener('pointercancel', () => fine(true));
  // dopo uno scorrimento il tocco non deve aprire la partita
  a.addEventListener('click', e => {
    if(trascinata || base){ e.preventDefault(); if(!trascinata){ base = 0; metti(0, true); } trascinata = false; }
  });
  sw.querySelector('.fx-del').onclick = e => { e.stopPropagation(); elimina(); };
}
function aggiornaHome(){
  ['gCirulla','gScopa','gTressette','gBriscola','gYacht'].forEach(id => {
    const b = document.querySelector('#'+id+' .badge'); if(b) b.remove();
  });
  if(typeof badge==='function') ['cirulla','scopa','tressette','briscola','yacht'].forEach(g => badge(g+'_save_v1', 'g'+g[0].toUpperCase()+g.slice(1)));
  const r = document.querySelector('.comandi .riprendi'), n = partiteAperte().length;
  if(r){ r.textContent = `▶︎ Riprendi (${n})`; r.hidden = !n; }
}
function iniziale(){
  const barra = el('comandi');
  if(!barra) return;
  const aperte = partiteAperte();
  const bottone = (t, fn, cls) => { const b = document.createElement('button'); b.type='button'; b.textContent=t; if(cls) b.className=cls; b.onclick=fn; barra.appendChild(b); };
  if(aperte.length) bottone(`▶︎ Riprendi (${aperte.length})`, ()=>finestraRiprendi(), 'riprendi');
  bottone('⚙️ Impostazioni', impostazioni);
}

if(PAGINA==='index') iniziale();
else if(MODULO) modulo();
else if(PAGINA==='burraco') burraco();
if(MODULO || PAGINA==='burraco') daIndirizzo();
})();
