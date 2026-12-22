/* FlyGames — misura lo schermo reale e dimensiona carte, tavolo, dadi e finestre. */
(function(){
'use strict';
const root = document.documentElement;
const pagina = (location.pathname.split('/').pop() || 'index.html').replace('.html','') || 'index';
const CARTE = ['cirulla','scopa','briscola','tressette'];
const set = (k,v) => root.style.setProperty(k, typeof v==='number' ? v+'px' : v);
const lim = (v,a,b) => Math.max(a, Math.min(b, v));

function profilo(){
  const w = innerWidth, h = innerHeight;
  const corto = Math.min(screen.width, screen.height), lungo = Math.max(screen.width, screen.height);
  // schermo esterno dell'iPhone Duo: 466 x 678 punti
  const cover = corto>=455 && corto<=480 && lungo>=650 && lungo<=710 && w>=440 && w<=720;
  root.classList.add('fu');
  root.classList.toggle('fu-cover-p', cover && w<h);
  root.classList.toggle('fu-cover-l', cover && w>=h);
  root.classList.toggle('fu-grande', w>=600 && h>=600);
  root.classList.toggle('fu-stretto', w<500);
  root.classList.toggle('fu-gioco', CARTE.includes(pagina) || pagina==='yacht');
  root.classList.toggle('fu-carte', CARTE.includes(pagina));
  root.classList.add('fu-'+(pagina==='index'?'home':pagina==='segnapunti'?'segna':pagina));
  set('--app-h', h);
  set('--vh', h*0.01+'px');
}

/* ---------- giochi di carte ---------- */
let nTavolo = 4;
function misuraCarte(){
  const body = document.body; if(!body) return;
  const cs = getComputedStyle(body);
  const H = innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const W = Math.min(1040, innerWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
  const alto = s => { const e = body.querySelector(':scope>'+s); if(!e) return 0;
    const c = getComputedStyle(e); return e.offsetHeight + parseFloat(c.marginTop) + parseFloat(c.marginBottom); };
  const fisso = alto('header') + alto('.msg') + alto('.footer') + 3*17 + 16;
  const R = Math.max(240, H - fisso);
  const tre = pagina!=='tressette';
  const colonne = tre ? 3 : (W>=700 ? 10 : 5);
  const righe = tre ? 1 : (colonne===10 ? 1 : 2);
  const cpu = lim(R*0.14, 34, 130);
  const quota = righe===2 ? 0.44 : 0.36;
  const perLargo = (W - (colonne-1)*8 - 8) / colonne / 0.59;
  const mano = Math.floor(lim(Math.min((R*quota - (righe-1)*8 - 10)/righe, perLargo), 70, 320));
  const hMano = mano*righe + (righe-1)*8 + 12;
  const hTav = Math.floor(Math.max(110, R - cpu - hMano));
  const wMazzo = Math.round(lim(Math.min(mano*0.36, hTav*0.3), 34, 84));
  set('--c-cpu', Math.floor(cpu));
  set('--c-mano', mano);
  set('--h-mano', hMano);
  set('--w-mano', Math.ceil(colonne*mano*0.59 + (colonne-1)*8 + 6));
  set('--h-tav', hTav);
  set('--w-mazzo', wMazzo);
  set('--pad-mazzo', wMazzo + 22);

  // carte sul tavolo: una o due righe, quella che le rende più grandi
  const n = Math.max(4, nTavolo);
  const utile = W - (wMazzo+22) - 12;
  const hMax = Math.min(mano*1.05, hTav-20);
  const una = Math.min(hMax, (utile - (n-1)*6)/n/0.59);
  const due = Math.min((hTav-22)/2, mano*1.05, (utile - (Math.ceil(n/2)-1)*6)/Math.ceil(n/2)/0.59);
  set('--c-tav', Math.floor(Math.max(una, due)));

  // banco a due caselle (+ mazzo): deve stare in larghezza e in altezza
  const gap = W<460 ? 12 : 22;
  const largoSlot = (W - 2*wMazzo*1.9 - 3*gap) / 2 / 0.59;
  set('--g-banco', gap);
  set('--c-slot', Math.floor(lim(Math.min(largoSlot, hTav-30, mano*1.15), 80, 330)));

  // carte coperte dell'avversario: sovrapposte quanto serve
  const quante = tre ? 3 : 10;
  const wr = cpu*0.59, spazio = W - (root.classList.contains('fu-cover-p') ? 168 : 8);
  const ml = tre ? (root.classList.contains('fu-grande') ? 8 : -wr*0.4)
                 : Math.min(4, (spazio - quante*wr)/(quante-1));
  set('--cpu-ml', Math.floor(ml));
}

/* ---------- Yacht ---------- */
function misuraYacht(){
  const body = document.body, sc = body && body.querySelector('.scorecard');
  const dz = body && body.querySelector('.zona-dadi'); if(!sc||!dz) return;
  set('--z-dadi', '1'); set('--r', '20'); sc.style.height = '';
  const cs = getComputedStyle(body);
  const H = innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const W = innerWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  set('--z-dadi', String(+lim(Math.min(H/650, W/420), 0.85, 1.35).toFixed(3)));
  const alt = e => e ? e.getBoundingClientRect().height : 0;
  const resto = alt(body.querySelector(':scope>header')) + alt(dz) + alt(body.querySelector(':scope>.msg')) + alt(body.querySelector(':scope>.footer')) + 22;
  // il taccuino prende tutto lo spazio che resta; righe e caratteri seguono
  const spazio = Math.max(230, H - resto);
  const largo = Math.min(940, W - 2);
  const colonna = (largo - 46) / 2;
  const righe = Math.max(body.querySelectorAll('#tabSup tr').length, body.querySelectorAll('#tabGiu tr').length, 9) + 1.05;
  let r = lim((spazio - 30) / righe, 18, 74);
  const misure = () => {
    set('--r', r.toFixed(2));
    set('--fn', lim(Math.min(r*0.54, colonna*0.56/6.2), 11, 30).toFixed(2));
    set('--fv', lim(Math.min(r*0.86, colonna*0.22*0.82), 15, 52).toFixed(2));
  };
  root.style.setProperty('--w-tacc', Math.floor(largo)+'px');
  misure(); sc.style.height = Math.floor(spazio) + 'px';
  for(let i=0; i<30 && r>17 && sc.scrollHeight > sc.clientHeight+1; i++){ r -= 0.8; misure(); }
  unaRiga(sc);
}
// nomi dei punteggi sempre su una riga: il carattere cala (uguale per tutti) finché ci stanno
function unaRiga(sc){
  const nomi = bonus => [...sc.querySelectorAll('#tabSup tr, #tabGiu tr')]
    .filter(tr => !tr.classList.contains('sezione') && tr.classList.contains('bonus')===bonus)
    .map(tr => tr.querySelector('td:first-child')).filter(Boolean);
  const largo = td => { const g = document.createRange(); g.selectNodeContents(td); return g.getBoundingClientRect().width; };
  const sta = td => largo(td) <= td.closest('table').getBoundingClientRect().width*0.57 - 6;
  let fn = parseFloat(root.style.getPropertyValue('--fn'));
  if(!fn) return;
  for(; fn>10 && !nomi(false).every(sta); fn -= 0.5) root.style.setProperty('--fn', (fn-0.5).toFixed(2));
  // la riga del bonus è la più lunga: si adatta per conto suo, senza rimpicciolire le altre
  nomi(true).forEach(td => {
    td.style.fontSize = '';
    for(let f=parseFloat(getComputedStyle(td).fontSize); f>8 && !sta(td); ){ f -= 0.5; td.style.fontSize = f+'px'; }
  });
}

/* ---------- finestre ---------- */
function adattaFinestra(){
  const m = document.getElementById('modalBody');
  const ov = document.getElementById('overlay');
  if(!m || !ov || !ov.classList.contains('on')) return;
  m.style.zoom = ''; m.classList.remove('fm-largo','fm-colonne');
  // collegamenti agli altri giochi: una fila di pulsanti invece di cinque righe
  const link = [...m.querySelectorAll(':scope>a[href$=".html"]')];
  if(link.length>1){
    const nav = document.createElement('div'); nav.className='fm-nav';
    link[0].before(nav); link.forEach(a=>{ a.textContent = a.textContent.replace('Vai a ','').replace(' →',''); nav.appendChild(a); });
  }
  // "Chiudi" è sempre l'ultimo pulsante
  const inRete = [...m.querySelectorAll(':scope>button.btn')].find(b=>/online/i.test(b.textContent) && /Chiudi/.test(b.previousElementSibling?.textContent||''));
  if(inRete) inRete.previousElementSibling.before(inRete);
  // pulsante principale in fondo, sempre visibile
  if(!m.querySelector('.fm-piede')){
    let u = m.lastElementChild;
    if(u && u.matches('button.btn, div:not(.fm-nav):not(.sf):not([class])') && (u.matches('button') || u.querySelector(':scope>button.btn'))){
      const p = document.createElement('div'); p.className='fm-piede'; u.before(p); p.appendChild(u);
    }
  }
  const troppo = () => m.scrollHeight > m.clientHeight + 2;
  if(!troppo()) return;
  if(innerWidth >= 640){
    m.classList.add('fm-largo');
    if(!m.querySelector('.fm-corpo')){
      const corpo = document.createElement('div'); corpo.className='fm-corpo';
      const figli = [...m.children].filter(e=>!e.matches('h2,.fm-piede,.fm-nav'));
      if(figli.length){ figli[0].before(corpo); figli.forEach(e=>corpo.appendChild(e)); }
    }
    m.classList.add('fm-colonne');
  }
  // ultimo ritocco: riduco un poco, mai sotto il limite di leggibilità
  for(let z=0.96; troppo() && z>=0.68; z-=0.04) m.style.zoom = z.toFixed(2);
}

let attesa = 0;
function tutto(){
  profilo();
  if(CARTE.includes(pagina)) misuraCarte();
  if(pagina==='yacht') misuraYacht();
  adattaFinestra();
}
function presto(){ cancelAnimationFrame(attesa); attesa = requestAnimationFrame(tutto); }

window.FlyUI = {
  // chiamata dal gioco prima di ridisegnare il tavolo, così le animazioni partono dalle misure giuste
  tavolo(n){ if(Math.max(4,n)!==Math.max(4,nTavolo)){ nTavolo=n; misuraCarte(); } else nTavolo=n; },
  adatta: tutto
};

profilo();
addEventListener('DOMContentLoaded', ()=>{
  tutto();
  const m = document.getElementById('modalBody'), ov = document.getElementById('overlay');
  if(m){
    const oss = new MutationObserver(()=>{ oss.disconnect(); adattaFinestra(); guarda(); });
    const guarda = () => { oss.observe(m,{childList:true}); oss.observe(ov,{attributes:true,attributeFilter:['class']}); };
    guarda();
  }
  if(pagina==='yacht'){
    let ultima = '';
    const t = document.querySelector('.scorecard');
    new MutationObserver(()=>{
      // il taccuino si ridisegna a ogni mossa: rimisuro solo se cambia il numero di righe
      const firma = t.querySelectorAll('tr').length + 'x' + innerWidth + 'x' + innerHeight;
      if(firma!==ultima){ ultima=firma; misuraYacht(); }
    }).observe(t,{childList:true,subtree:true});
  }
});
addEventListener('load', presto);
if(document.fonts) document.fonts.ready.then(presto);
addEventListener('resize', presto);
addEventListener('orientationchange', ()=>{ presto(); setTimeout(tutto,80); setTimeout(tutto,320); });
if(window.visualViewport) visualViewport.addEventListener('resize', presto);
})();

/* un messaggio lungo si rimpicciolisce quanto basta, senza spostare il tavolo */
addEventListener('DOMContentLoaded', ()=>{
  const m = document.querySelector('body>.msg');
  if(!m || !document.documentElement.classList.contains('fu-carte')) return;
  const stringi = () => {
    oss.disconnect();
    m.style.removeProperty('font-size');
    for(let f=parseFloat(getComputedStyle(m).fontSize)-0.5; f>=9 && m.scrollHeight>m.clientHeight+1; f-=0.5) m.style.setProperty('font-size', f+'px', 'important');
    oss.observe(m, {childList:true, subtree:true, characterData:true});
  };
  const oss = new MutationObserver(stringi);
  stringi();
  addEventListener('resize', stringi);
});

if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>window.FlyUI.adatta());
