const $=s=>document.querySelector(s),A=$('#app');
const LS=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const sv=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY=864e5,BOX=[0,1,2,4,8,16,32]; // intervalles (jours) par boîte de Leitner
let base=[],user=LS('user',[]),prog=LS('prog',{}),act=LS('act',{}),flt=LS('flt',{lvl:[],cat:[]}),mode=LS('mode','theme');
let view='ex',card=null,res=null,fopen=false,last=null,q='',sess={n:0,ok:0};const SESS=20;
const all=()=>[...base,...user],pk=w=>w.id+'|'+mode;
const fix=w=>(w.id=w.id||w.es+'|'+(w.pos||''),w);
const pool=()=>all().filter(w=>(!flt.lvl.length||flt.lvl.includes(w.lvl))&&(!flt.cat.length||flt.cat.includes(w.cat)));

// ---- Correction tolérante : accents, majuscules, articles, ponctuation
const norm=s=>s.toLowerCase().replace(/’/g,"'").normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(.*?\)/g,'').replace(/[¿?¡!.,]/g,'').replace(/\s+/g,' ').trim();
const art=(s,es)=>s.replace(es?/^(el|la|los|las|un|una)\s+/:/^(l'|s'|(le|la|les|un|une|se)\s+)/,'');
const alts=s=>(s||'').split(/[;/]/).map(x=>x.trim()).filter(Boolean);
function check(inp){
  const w=card,th=mode==='theme',g=art(norm(inp),th),f=l=>alts(l).map(x=>art(norm(x),th));
  if(f(th?w.es:w.fr).includes(g))return{r:1,acc:th&&!alts(w.es).some(x=>x.toLowerCase()===art(inp.toLowerCase().trim(),1))};
  if(th&&w.va&&f(w.va).includes(g))return{r:2};
  return{r:0};
}

// ---- Répétition espacée : raté → boîte 0 (revient vite), réussi → boîte+1 (délai croissant)
function next(){
  const p=pool();res=null;card=null;if(!p.length)return;
  const now=Date.now();let d=p.filter(w=>!prog[pk(w)]||prog[pk(w)].due<=now);
  if(!d.length)d=p.slice().sort((a,b)=>prog[pk(a)].due-prog[pk(b)].due).slice(0,10);
  if(d.length>1)d=d.filter(w=>w!==last);
  const wt=d.map(w=>prog[pk(w)]?7-prog[pk(w)].box:4);let r=Math.random()*wt.reduce((a,b)=>a+b,0);
  card=d.find((w,i)=>(r-=wt[i])<0)||d[0];
}
function commit(){
  if(!card||!res||res.done)return;res.done=1;
  const k=pk(card),p=prog[k]||{box:0,ok:0,ko:0,due:0},ok=res.r>0;
  ok?(p.box=Math.min(6,p.box+1),p.ok++):(p.box=0,p.ko++);
  p.due=Date.now()+BOX[p.box]*DAY;prog[k]=p;
  const d=new Date().toLocaleDateString('sv'),a=act[d]||{n:0,ok:0};a.n++;if(ok)a.ok++;act[d]=a;
  sv('prog',prog);sv('act',act);last=card;sess.n++;if(ok)sess.ok++;
}

// ---- Vues
function filt(){
  const lv=[...new Set(all().map(w=>w.lvl))].sort(),ct=[...new Set(all().map(w=>w.cat))].sort(),n=flt.lvl.length+flt.cat.length;
  const ch=(k,a)=>a.map(v=>`<button class="chip ${flt[k].includes(v)?'on':''}" data-k="${k}" data-v="${esc(v)}">${esc(v)}</button>`).join('');
  return `<details class="flt" ${fopen?'open':''}><summary>Filtres${n?' ('+n+')':''} · ${pool().length} mots</summary><div class="chips">${ch('lvl',lv)}</div><div class="chips">${ch('cat',ct)}</div></details>`;
}
function exH(){
  const th=mode==='theme';
  let h=filt()+`<div class="seg">${[['theme','Thème FR→ES'],['version','Version ES→FR']].map(([m,t])=>`<button data-m="${m}" class="${mode===m?'on':''}">${t}</button>`).join('')}</div>`;
  if(sess.fin)return h+`<div class="card"><div class="q">Série terminée</div><p>${sess.ok} / ${sess.n} réponses justes.</p><button class="b" data-a="again">Nouvelle série</button></div>`;
  if(!card)return h+'<p class="mut">Aucun mot pour ces filtres.</p>';
  const w=card;
  h+=`<div class="card fc" style="--c:${COL[w.cat]||'#14213d'}"><div class="bar"><i style="width:${100*sess.n/SESS}%"></i></div><div class="tags"><span class="tag c">${IC[w.cat]||''} ${esc(w.cat)}</span><span class="tag">${esc(w.lvl)}</span><span class="tag">${esc(w.pos)}</span></div><div class="q">${esc(th?w.fr:(w.g?w.g+' ':'')+w.es)}${th?'':`<button type="button" class="ic" data-a="say" data-t="${esc(w.es)}">🔊</button>`}</div>`;
  if(!res)return h+`<form id="f"><input id="in" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${th?'En espagnol…':'En français…'}"><button class="b">Valider</button><button type="button" class="b g" data-a="skip">Je ne sais pas</button></form></div>`;
  const ans=th?(w.g?w.g+' ':'')+w.es:w.fr;
  return h+`<div class="verdict ${res.r?'ok':'ko'}"><b>${res.r?'✓ Correct':'✗ Raté'}</b>${res.acc?' — attention aux accents':''}${res.r==2?' — variante américaine ; en castillan : '+esc(w.es):''}</div><p class="q">${esc(ans)}<button class="ic" data-a="say" data-t="${esc(w.es)}">🔊</button></p>${w.va?`<p class="mut">Amérique latine : ${esc(w.va)}</p>`:''}${w.ex?`<p><i>${esc(w.ex)}</i><br><small>${esc(w.exfr)}</small></p>`:''}${res.r||res.done?'':'<button class="b g" data-a="ovr">Compter juste</button>'}<button class="b" data-a="next">Suivant</button></div>`;
}
function listH(){
  const s=norm(q),p=pool().filter(w=>!s||norm(w.es+' '+w.fr).includes(s)).sort((a,b)=>a.es.localeCompare(b.es,'es'));
  return p.slice(0,150).map(w=>`<div class="row"><b>${esc((w.g?w.g+' ':'')+w.es)}</b> — ${esc(w.fr)}<br><small>${esc([w.pos,w.lvl,w.cat].join(' · '))}${w.va?' · Amérique latine : '+esc(w.va):''}</small>${w.ex?`<br><small><i>${esc(w.ex)}</i></small>`:''}</div>`).join('')+(p.length>150?`<p class="mut">+${p.length-150} autres : affinez la recherche.</p>`:'')||'<p class="mut">Aucun résultat.</p>';
}
const vocH=()=>filt()+`<input id="q" type="search" placeholder="Rechercher…" value="${esc(q)}"><div id="list">${listH()}</div>`;
function stH(){
  const ws=all(),now=Date.now();
  const row=(m,t)=>{const v=ws.map(w=>prog[w.id+'|'+m]).filter(Boolean),ok=v.reduce((a,p)=>a+p.ok,0),n=ok+v.reduce((a,p)=>a+p.ko,0),mas=v.filter(p=>p.box>=4).length;
    return `<div class="card"><b>${t}</b><p>${v.length}/${ws.length} mots vus · ${mas} maîtrisés (boîte ≥ 4) · ${v.filter(p=>p.due<=now).length} à réviser<br>Réussite : ${n?Math.round(100*ok/n):0} % (${n} réponses)</p><div class="bar"><i style="width:${ws.length?100*mas/ws.length:0}%"></i></div></div>`};
  const days=[...Array(7)].map((_,i)=>new Date(now-i*DAY).toLocaleDateString('sv')).map(d=>`${d.slice(5)} : ${act[d]?act[d].n+' réponses ('+Math.round(100*act[d].ok/act[d].n)+' %)':'—'}`);
  return row('theme','Thème FR→ES')+row('version','Version ES→FR')+`<div class="card"><b>7 derniers jours</b><p>${days.join('<br>')}</p></div>`;
}
const addH=()=>`<div class="card"><b>Ajouter un mot</b><form id="af"><input name="es" placeholder="Espagnol" required><input name="fr" placeholder="Français" required><input name="pos" placeholder="Nature (nom, verbe…)"><input name="g" placeholder="Genre (el / la)"><input name="lvl" placeholder="Niveau (A2, B1, B2, C1)"><input name="cat" placeholder="Catégorie"><input name="ex" placeholder="Phrase d'exemple"><input name="va" placeholder="Variante Amérique latine"><button class="b">Ajouter</button></form></div>
<div class="card"><b>Importer (CSV ou JSON)</b><p class="mut">CSV avec en-tête : es,fr,pos,g,lvl,cat,ex,exfr,va (séparateur , ou ;)</p><input type="file" id="file" accept=".csv,.json,.txt"><textarea id="ta" rows="5" placeholder="…ou collez le contenu ici"></textarea><button class="b" data-a="imp">Importer</button><button class="b g" data-a="exp">Mes mots</button><button class="b g" data-a="bk">Sauvegarde complète</button><p id="msg" class="mut">${user.length} mot(s) perso</p></div>
<div class="card"><button class="b g" data-a="rp">Réinitialiser la progression</button><button class="b g" data-a="ru">Supprimer mes mots</button></div>`;
const IC={business:'💼',administration:'🗂️',émotions:'💛',nature:'🌿',voyages:'✈️',transport:'🚆',technologie:'💻',alimentation:'🍽️',santé:'🩺',maison:'🏠',société:'🏛️'};
const COL={business:'#2f5d9e',administration:'#6b5b95',émotions:'#d4577a',nature:'#3f8f5a',voyages:'#d98324',transport:'#2f8fa8',technologie:'#5a6bd6',alimentation:'#c8553d',santé:'#27a38c',maison:'#a8793f',société:'#8a5a9e'};
function hdr(){
  const k=i=>new Date(Date.now()-i*DAY).toLocaleDateString('sv');let s=0,i=act[k(0)]?0:1;while(act[k(i)]){s++;i++}
  return `<header class="top"><div><div class="brand">Español</div><small>${all().length} mots · objectif C1</small></div><div class="stats"><span>🔥 ${s}</span><span>${(act[k(0)]||{n:0}).n} aujourd'hui</span></div></header>`;
}
function catH(){
  const cs=[...new Set(all().map(w=>w.cat))].sort();
  const t=cs.map(c=>{const ws=all().filter(w=>w.cat===c),m=ws.filter(w=>(prog[w.id+'|'+mode]||{}).box>=4).length;
    return `<button class="tile ${flt.cat.includes(c)?'on':''}" style="--c:${COL[c]||'#14213d'}" data-k="cat" data-v="${esc(c)}"><span class="ico">${IC[c]||'📘'}</span><b>${esc(c)}</b><small>${m}/${ws.length} maîtrisés</small><i style="width:${100*m/ws.length}%"></i></button>`}).join('');
  return `<h2>Thèmes</h2><p class="mut">Touchez un ou plusieurs thèmes, puis lancez la série. Rien de sélectionné = tout le vocabulaire.</p><div class="grid">${t}</div><button class="b" data-view="ex">Travailler${flt.cat.length?' ('+flt.cat.length+')':''}</button>`;
}
function render(){
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.view===view));
  A.innerHTML=hdr()+{ex:exH,cat:catH,voc:vocH,st:stH,add:addH}[view]();
  if(!res&&$('#in'))$('#in').focus();
}

// ---- Import
function csv(t){
  const f=t.split('\n')[0],d=f.includes('|')?'|':f.includes(';')?';':',',rows=[];let r=[],c='',inq=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(inq){if(ch=='"'){if(t[i+1]=='"'){c+='"';i++}else inq=false}else c+=ch}
    else if(ch=='"')inq=true;
    else if(ch==d){r.push(c);c=''}
    else if(ch=='\n'||ch=='\r'){if(ch=='\r'&&t[i+1]=='\n')i++;r.push(c);c='';if(r.some(x=>x.trim()))rows.push(r);r=[]}
    else c+=ch}
  r.push(c);if(r.some(x=>x.trim()))rows.push(r);
  const h=rows.shift().map(x=>x.trim().toLowerCase());
  return rows.map(r=>Object.fromEntries(h.map((k,i)=>[k,(r[i]||'').trim()])));
}
function addWords(rows){
  let n=0;
  for(const r of rows){const es=(r.es||'').trim(),fr=(r.fr||'').trim();if(!es||!fr)continue;
    const id='u:'+es+'|'+fr;if(user.some(w=>w.id===id))continue;
    user.push({id,es,fr,pos:r.pos||'',g:r.g||'',lvl:(r.lvl||'B2').toUpperCase(),cat:r.cat||'perso',ex:r.ex||'',exfr:r.exfr||'',va:r.va||''});n++}
  sv('user',user);return n;
}

// ---- Événements
document.addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t)return;const d=t.dataset,a=d.a;
  if(d.view){commit();view=d.view;render();return}
  if(d.k){commit();const l=flt[d.k],i=l.indexOf(d.v);i<0?l.push(d.v):l.splice(i,1);sv('flt',flt);next();render();return}
  if(d.m){commit();mode=d.m;sv('mode',mode);next();render();return}
  if(a==='next'){commit();if(sess.n>=SESS){sess.fin=1;card=null;res=null}else next();render()}
  if(a==='again'){sess={n:0,ok:0};next();render()}
  if(a==='say'&&window.speechSynthesis){const u=new SpeechSynthesisUtterance(d.t);u.lang='es-ES';speechSynthesis.cancel();speechSynthesis.speak(u)}
  if(a==='skip'){res={r:0};render()}
  if(a==='ovr'){res.r=1;render()}
  if(a==='imp'){
    const t=$('#ta').value.replace(/^\uFEFF/,'').trim();let n=0;
    try{const j=t[0]==='['||t[0]==='{'?JSON.parse(t):csv(t);if(j.prog){user=j.user||[];prog=j.prog;act=j.act||{};sv('user',user);sv('prog',prog);sv('act',act);n=user.length}else n=addWords(Array.isArray(j)?j:j.words||[])}
    catch(x){$('#msg').textContent='Format invalide : '+x.message;return}
    $('#msg').textContent=n+' mot(s) ajouté(s)';next();
  }
  if(a==='exp')$('#ta').value=JSON.stringify(user,null,1);
  if(a==='bk')$('#ta').value=JSON.stringify({user,prog,act});
  if(a==='rp'&&confirm('Réinitialiser toute la progression ?')){prog={};act={};sv('prog',prog);sv('act',act);next();render()}
  if(a==='ru'&&confirm('Supprimer tous vos mots ?')){user=[];sv('user',user);flt={lvl:[],cat:[]};sv('flt',flt);next();render()}
});
document.addEventListener('submit',e=>{
  e.preventDefault();const f=e.target;
  if(f.id==='f'){if(!$('#in').value.trim())return;res=check($('#in').value);render()}
  if(f.id==='af'){addWords([Object.fromEntries(new FormData(f))]);next();render()}
});
document.addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;$('#list').innerHTML=listH()}});
document.addEventListener('change',e=>{if(e.target.id==='file'&&e.target.files[0]){const r=new FileReader();r.onload=()=>$('#ta').value=r.result;r.readAsText(e.target.files[0])}});
A.addEventListener('toggle',e=>{if(e.target.matches('details.flt'))fopen=e.target.open},true);

(async()=>{
  try{base=(await(await fetch('data/vocab.json')).json()).map(fix)}catch{}
  user.forEach(fix);flt.cat=flt.cat.filter(c=>all().some(w=>w.cat===c));sv('flt',flt);next();render();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
})();
