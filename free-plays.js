/* Caccia ai Premi - registro privato delle giocate dei concorsi gratuiti.
   Nessun nome, spunta o data e' pubblicato nel repository o inviato a un server. */
(function(){
 'use strict';
 const KEY='caccia_ai_premi_gratuiti_giocate_v1';
 const IDS=['io','familiare1','familiare2','familiare3','familiare4','familiare5'];
 const DEFAULT_NAMES=['Io','Familiare 1','Familiare 2','Familiare 3','Familiare 4','Familiare 5'];
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const dayNow=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const formatDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'—';
 const validDate=s=>{if(typeof s!=='string'||!/^20\d\d-\d\d-\d\d$/.test(s))return false;const d=new Date(s+'T12:00:00');return d.getFullYear()===Number(s.slice(0,4))&&d.getMonth()+1===Number(s.slice(5,7))&&d.getDate()===Number(s.slice(8,10))};
 const startState=()=>({version:1,configured:false,people:IDS.map((id,i)=>({id,name:DEFAULT_NAMES[i]})),plays:{}});
 function cleanState(raw){
  const s=startState();
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return s;
  const source=Array.isArray(raw.people)?raw.people:[];
  for(let i=0;i<IDS.length;i++){
   const match=source.find(x=>x&&x.id===IDS[i]);
   if(match&&typeof match.name==='string'&&match.name.trim())s.people[i].name=match.name.trim().slice(0,42);
  }
  s.configured=!!raw.configured;
  const input=(raw.plays&&typeof raw.plays==='object'&&!Array.isArray(raw.plays))?raw.plays:{};
  for(const [contest,days] of Object.entries(input).slice(0,700)){
   if(!/^G\d{3,5}$/.test(contest)||!days||typeof days!=='object'||Array.isArray(days))continue;
   const entries={};
   for(const [date,people] of Object.entries(days).slice(0,1200)){
    if(!validDate(date)||!Array.isArray(people))continue;
    const keep=[...new Set(people.filter(x=>IDS.includes(x)))];
    if(keep.length)entries[date]=keep;
   }
   if(Object.keys(entries).length)s.plays[contest]=entries;
  }
  return s;
 }
 let storageOK=true, state;
 try{state=cleanState(JSON.parse(localStorage.getItem(KEY)||'null'));}catch(e){state=startState();storageOK=false;}
 let selectedDay=dayNow();
 function persist(next){
  try{localStorage.setItem(KEY,JSON.stringify(next));storageOK=true;state=next;return true;}
  catch(e){storageOK=false;alert('Non riesco a salvare le spunte sul telefono. Verifica spazio e autorizzazioni del browser ed esporta un backup.');return false;}
 }
 /* Il frammento #partecipanti= non raggiunge il server: e' solo un modo
    facoltativo per configurare il telefono senza inserire nomi nel codice pubblico. */
 function configureFromFragment(){
  try{
   const params=new URLSearchParams(location.hash.replace(/^#/,''));
   const value=params.get('partecipanti');if(value===null)return;
   const names=value.split('|').map(s=>s.trim());
   if(names.length===6&&names.every(s=>s&&s.length<=42)){
    const next=cleanState(state);next.people.forEach((p,i)=>{p.name=names[i]});next.configured=true;
    persist(next);
   }
   history.replaceState(null,'',location.pathname+location.search);
  }catch(e){/* L'app funziona anche senza configurazione da link. */}
 }
 configureFromFragment();
 function playedList(contest,date){return (state.plays[contest]||{})[date]||[]}
 function allowedOn(c,date){return validDate(date)&&date<=dayNow()&&(!c.start||date>=c.start)&&(!c.end||date<=c.end)}
 function contestById(id){
  try{return [...(data.freeContests||[]),...(data.freeArchived||[])].find(c=>c.id===id)||null}catch(e){return null}
 }
 function historyFor(cid){return Object.entries(state.plays[cid]||{}).filter(([,v])=>v.length).sort(([a],[b])=>b.localeCompare(a));}
 function allParticipants(cid){return new Set(historyFor(cid).flatMap(([,v])=>v));}
 function lastFor(cid,pid){const found=historyFor(cid).find(([,ids])=>ids.includes(pid));return found?found[0]:'';}
 function tickHTML(c){
  const entries=playedList(c.id,selectedDay),allow=allowedOn(c,selectedDay),count=entries.length;
  const people=state.people.map(p=>{
   const chosen=entries.includes(p.id);
   const last=lastFor(c.id,p.id);
   return `<label class="fp-person ${chosen?'fp-done':last?'fp-previous':''} ${!allow?'fp-disabled':''}">
    <input type="checkbox" data-fp-check="1" data-fp-contest="${esc(c.id)}" data-fp-person="${esc(p.id)}" ${chosen?'checked':''} ${allow?'':'disabled'}>
    <span><strong>${esc(p.name)}</strong>${chosen?'<small>✓ Giocato</small>':last?'<small>Ultima: '+esc(formatDate(last))+'</small>':'<small>Non segnato</small>'}</span>
   </label>`;
  }).join('');
  return `<div class="fp-ticks">${people}</div><div class="fp-note">${allow?'Le spunte indicano chi hai già fatto partecipare.':'La data scelta è fuori dal periodo di partecipazione oppure è futura: qui puoi solo consultare.'} Verifica nel regolamento frequenza, account e requisiti per ciascuna persona.</div>`;
 }
 function card(c){
  const count=playedList(c.id,selectedDay).length,entries=playedList(c.id,selectedDay),ever=allParticipants(c.id);
  const done=state.people.filter(p=>entries.includes(p.id)).map(p=>p.name).join(', ');
  return `<section class="fp-card" data-fp-card="${esc(c.id)}"><details class="fp-card-details">
   <summary><span>☑️ Hanno giocato: <strong>${ever.size}/6</strong> in totale · ${esc(formatDate(selectedDay))}: ${count}/6</span><span class="fp-openhint">${count?esc(done):ever.size?'Vedi chi ha già giocato':'Segna per chi hai giocato'} ▾</span></summary>
   ${tickHTML(c)}
  </details></section>`;
 }
 function detail(c){
  const entries=playedList(c.id,selectedDay),valid=allowedOn(c,selectedDay);
  const list=historyFor(c.id),ever=allParticipants(c.id);
  const hist=list.slice(0,35).map(([d,ids])=>`<div class="fp-history-row"><span>${esc(formatDate(d))}</span><span>${esc(state.people.filter(p=>ids.includes(p.id)).map(p=>p.name).join(', '))}</span></div>`).join('');
  return `<section id="fpDetail" class="fp-detail" data-fp-detail="${esc(c.id)}">
   <div class="fp-heading"><strong>🗓️ Per chi hai giocato?</strong><span>${ever.size}/6 persone almeno una volta · ${entries.length}/6 nel giorno scelto</span></div>
   <div class="fp-date-row"><label>Giorno da consultare o compilare <input type="date" data-fp-day="1" value="${esc(selectedDay)}" max="${dayNow()}"></label><button type="button" class="fp-small-button" data-fp-today="1">Oggi</button></div>
   ${tickHTML(c)}
   <p class="fp-note"><strong>Attenzione:</strong> questa è soltanto una lista personale, non invia partecipazioni. Ogni concorso può consentire una sola giocata complessiva, giornaliera o per nucleo familiare; rispetta il regolamento. ${c.limits?'<strong>Limiti indicati:</strong> '+esc(c.limits):''}</p>
   <details class="fp-history"><summary>📚 Storico giocate di questo concorso (${list.length} ${list.length===1?'giorno':'giorni'})</summary>${hist||'<p class="fp-note">Nessuna partecipazione registrata.</p>'}${list.length>35?'<p class="fp-note">Gli altri giorni rimangono salvati nel registro e nel backup.</p>':''}</details>
   ${valid?'':'<p class="fp-note"><strong>Data fuori periodo:</strong> puoi consultare lo storico, ma non aggiungere spunte.</p>'}
  </section>`;
 }
 function toolbar(){
  const active=state.plays;
  const checked=Object.entries(active).map(([cid,days])=>({cid,ids:days[selectedDay]||[]})).filter(x=>x.ids.length);
  const total=checked.reduce((sum,x)=>sum+x.ids.length,0);
  const inputs=state.people.map((p,i)=>`<label class="fp-name-input">${i===0?'Tu':'Familiare '+i}<input type="text" data-fp-name="${esc(p.id)}" maxlength="42" value="${esc(p.name)}" autocomplete="off" required></label>`).join('');
  return `<section class="fp-toolbar"><div class="fp-toolbar-title"><div><strong>👨‍👩‍👧‍👦 Registro giocate gratuite</strong><p>Ogni spunta vale per una persona, un concorso e un giorno. Le registrazioni dei giorni passati restano disponibili.</p></div><span class="fp-counter">${total} spunte · ${checked.length} concorsi</span></div>
   <div class="fp-date-row"><label>Giornata da controllare <input type="date" data-fp-day="1" value="${esc(selectedDay)}" max="${dayNow()}"></label><button type="button" class="fp-small-button" data-fp-today="1">Oggi</button></div>
   <details class="fp-settings"><summary>⚙️ Imposta i nomi dei 6 partecipanti ${state.configured?'':'(da configurare)'}</summary><div class="fp-name-grid">${inputs}</div><button type="button" class="fp-small-button fp-save" data-fp-save-names="1">Salva i nominativi</button><p class="fp-note">I nomi e le giocate rimangono soltanto su questo dispositivo; sono inclusi nel backup «Esporta le mie scelte».</p></details>
   <div class="fp-date-row"><button type="button" class="fp-small-button" data-fp-export="1">⬇️ Esporta giocate e preferenze</button><button type="button" class="fp-small-button" data-fp-import="1">⬆️ Importa backup</button></div>
   <div class="fp-note">Le partecipazioni non sono inviate dall'app. Alcuni regolamenti prevedono una sola giocata per persona o per nucleo familiare, o richiedono un account individuale. ${storageOK?'':'⚠️ Il salvataggio locale non è disponibile: verifica il browser.'}</div>
  </section>`;
 }
 function refreshVisible(){
  const blocks=[...document.querySelectorAll('[data-fp-card]')].map(x=>({old:x,cid:x.getAttribute('data-fp-card'),open:x.querySelector('details')?.open||false}));
  blocks.forEach(({old,cid,open})=>{
   const c=contestById(cid);if(!c)return;
   const temp=document.createElement('div');temp.innerHTML=card(c);const replacement=temp.firstElementChild;
   old.replaceWith(replacement);
   const details=replacement.querySelector('details');if(details)details.open=open;
  });
  const modal=document.querySelector('[data-fp-detail]');
  if(modal){const c=contestById(modal.getAttribute('data-fp-detail'));if(c){const opened=modal.querySelector('.fp-history')?.open;const temp=document.createElement('div');temp.innerHTML=detail(c);const replacement=temp.firstElementChild;modal.replaceWith(replacement);if(opened)replacement.querySelector('.fp-history').open=true;}}
  const tb=document.getElementById('fpToolbar');if(tb&&!tb.hidden)tb.innerHTML=toolbar();
 }
 function mark(cid,pid,checked){
  if(!/^G\d{3,5}$/.test(cid)||!IDS.includes(pid))return;
  const c=contestById(cid);if(!c||!allowedOn(c,selectedDay))return;
  const next=cleanState(state),entries=new Set((next.plays[cid]||{})[selectedDay]||[]);
  if(checked)entries.add(pid);else entries.delete(pid);
  if(!next.plays[cid])next.plays[cid]={};
  if(entries.size)next.plays[cid][selectedDay]=[...entries];else delete next.plays[cid][selectedDay];
  if(!Object.keys(next.plays[cid]).length)delete next.plays[cid];
  if(persist(next))refreshVisible();
 }
 function setDay(v){if(!validDate(v)||v>dayNow())return;selectedDay=v;refreshVisible();}
 function setNames(button){
  const parent=button.closest('.fp-settings');if(!parent)return;
  const inputs=[...parent.querySelectorAll('[data-fp-name]')];
  if(inputs.length!==6)return;
  const values=inputs.map(x=>x.value.trim());
  if(values.some(x=>!x||x.length>42)){alert('Scrivi sei nomi, uno per partecipante (massimo 42 caratteri).');return;}
  if(new Set(values.map(x=>x.toLocaleLowerCase('it-IT'))).size!==6){alert('Per non confondere le spunte, usa un nome diverso per ogni persona.');return;}
  const next=cleanState(state);next.people.forEach((p,i)=>{p.name=values[i]});next.configured=true;
  if(persist(next))refreshVisible();
 }
 function importData(raw){
  if(!raw||raw.version!==1)throw new Error('Dati delle giocate gratuiti non compatibili.');
  const next=cleanState(raw);
  if(!persist(next))throw new Error('Impossibile salvare il registro giocate sul telefono.');
  refreshVisible();return true;
 }
 function exportData(){return JSON.parse(JSON.stringify(state));}
 function injectCSS(){
  if(document.getElementById('fpStyles'))return;
  const st=document.createElement('style');st.id='fpStyles';st.textContent=`
#fpToolbar[hidden]{display:none!important}.fp-toolbar,.fp-detail{margin:12px 0;padding:16px;border:1px solid #d5e6da;background:#f5faf5;border-radius:16px;color:#24513a}
.fp-toolbar-title,.fp-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.fp-toolbar-title strong,.fp-heading strong{font-size:16px}.fp-toolbar-title p{font-size:13px;color:#536d5b;margin:5px 0 0}.fp-counter{font-size:12px;background:#dcefe1;padding:7px 10px;border-radius:9px;font-weight:700;white-space:nowrap}
.fp-date-row{display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin:11px 0}.fp-date-row label{font-size:12px;font-weight:700;color:#476654;display:flex;gap:5px;flex-direction:column}.fp-date-row input{border:1px solid #b9d1c1;border-radius:10px;background:white;padding:9px;color:#183a26;font:inherit;min-height:42px}.fp-small-button{border:1px solid #80ac8b!important;background:white!important;color:#215136!important;border-radius:10px!important;padding:11px 13px!important;font-weight:700;cursor:pointer}
.fp-card{border:1px solid #d5e6da;border-radius:11px;margin:6px 0;padding:9px 10px;background:#f6faf5}.fp-card summary{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;cursor:pointer;font-size:13px;color:#28573b}.fp-card .fp-openhint{font-size:11px;color:#65816b;max-width:100%;overflow-wrap:anywhere}.fp-card summary::marker{content:''}.fp-card summary::-webkit-details-marker{display:none}
.fp-ticks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:11px 0}.fp-person{display:flex;gap:8px;align-items:center;padding:9px;border:1px solid #d4dfd6;border-radius:10px;background:white;min-width:0;cursor:pointer}.fp-person input{width:20px;height:20px;flex-shrink:0;accent-color:#28794b}.fp-person strong{font-size:13px;overflow-wrap:anywhere}.fp-person small{display:block;color:#6b816f;font-size:10px;margin-top:3px}.fp-person.fp-done{background:#e5f5e9;border-color:#70b78e}.fp-person.fp-previous{background:#f1f8f2;border-color:#cee4d2}.fp-person.fp-disabled{opacity:.68;cursor:not-allowed}.fp-note{font-size:11px;color:#536b58;line-height:1.55;margin:9px 0}.fp-detail{margin:20px 0;background:#f7fbf7}.fp-detail .fp-heading{padding-bottom:6px;border-bottom:1px solid #d8e6d9}.fp-detail .fp-heading span{font-size:12px;color:#37664b;font-weight:700}
.fp-history{border-top:1px solid #d5e5d7;padding-top:10px;margin-top:16px;font-size:12px}.fp-history summary,.fp-settings summary{font-weight:750;color:#285a3e;cursor:pointer}.fp-history-row{display:grid;grid-template-columns:95px minmax(0,1fr);gap:10px;padding:8px 0;border-bottom:1px solid #e0e9e1;color:#395849}.fp-history-row span:last-child{overflow-wrap:anywhere}
.fp-settings{border:1px solid #dae8dc;background:white;border-radius:12px;padding:12px;margin:14px 0}.fp-name-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.fp-name-input{font-size:12px;font-weight:700;color:#43634e}.fp-name-input input{width:100%;min-width:0;box-sizing:border-box;margin-top:4px;padding:10px;border:1px solid #bfcebf;border-radius:9px;font:inherit;font-weight:500}.fp-save{background:#235e40!important;color:#fff!important}
@media(max-width:480px){.fp-toolbar{padding:12px}.fp-card{padding:9px}.fp-ticks{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.fp-person{padding:7px 5px;gap:6px}.fp-person strong{font-size:12px}.fp-name-grid{grid-template-columns:1fr}.fp-counter{white-space:normal}}
@media print{.fp-toolbar,.fp-ticks,.fp-settings,.fp-card{display:none!important}}`;
  document.head.appendChild(st);
 }
 function init(){injectCSS();document.addEventListener('change',event=>{
   const el=event.target;
   if(el?.matches?.('[data-fp-check]'))mark(el.dataset.fpContest,el.dataset.fpPerson,el.checked);
   else if(el?.matches?.('[data-fp-day]'))setDay(el.value);
  });
  document.addEventListener('click',event=>{
   const b=event.target?.closest?.('[data-fp-today],[data-fp-save-names],[data-fp-export],[data-fp-import]');if(!b)return;
   if(b.hasAttribute('data-fp-today'))setDay(dayNow());
   else if(b.hasAttribute('data-fp-export')){if(typeof window.exportChoices==='function')window.exportChoices();else alert('Esportazione non disponibile. Apri Da acquistare > Le tue scelte.');}
   else if(b.hasAttribute('data-fp-import')){const input=document.getElementById('importChoices');if(input)input.click();else alert('Importazione non disponibile.');}
   else setNames(b);
  });
  window.addEventListener('storage',event=>{if(event.key===KEY){try{state=cleanState(JSON.parse(event.newValue||'null'));refreshVisible()}catch(e){}}});
 }
 window.FreePlayTracker={toolbar,card,detail,exportData,importData,refreshVisible,getState:()=>exportData(),setDay};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();