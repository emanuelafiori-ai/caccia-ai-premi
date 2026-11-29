/* Caccia ai Premi - Registro scontrini v1.2, OCR di dettaglio e foto piu nitide, elaborazione e archivio sul dispositivo. */
(function () {
  'use strict';
  const DB_NAME = 'caccia-ai-premi-scontrini-v1';
  const DB_VERSION = 1;
  const CDNV5 = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, k => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const norm = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  const todayISO = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
  const pretty = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4) : 'Da verificare';
  const cleanAmount = v => String(v || '').replace(/[^\d,.]/g,'').trim();
  const timeNow = () => new Date().toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
  let dbPromise, receiptList = [], ready = false, editingId = null, photoBlob = null, photoUrl = null;
  let savedPhotoId = null, selected = new Map(), suggestions = [], suggestionText = '', ocrBusy = false, saveBusy = false;
  let cropObjectURL = null, cropRect = null, cropDrag = null, cropImageBlob = null;

  function openDB() {
    if (!dbPromise) dbPromise = new Promise((resolve,reject) => {
      if (!('indexedDB' in window)) { reject(new Error('Il browser non supporta l\'archivio locale IndexedDB.')); return; }
      const req = indexedDB.open(DB_NAME,DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('receipts')) db.createObjectStore('receipts',{keyPath:'id'});
        if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos',{keyPath:'id'});
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Impossibile aprire il registro.'));
      req.onblocked = () => reject(new Error('Chiudi le altre schede di Caccia ai Premi e riprova.'));
    });
    return dbPromise;
  }
  async function getAllReceipts() {
    const db = await openDB();
    return new Promise((resolve,reject) => {
      const tx = db.transaction('receipts','readonly'); const req = tx.objectStore('receipts').getAll();
      req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);tx.onerror=()=>reject(tx.error);
    });
  }
  async function getPhoto(id) {
    const db=await openDB();return new Promise((resolve,reject)=>{
      const tx=db.transaction('photos','readonly');const req=tx.objectStore('photos').get(id);
      req.onsuccess=()=>resolve(req.result?.image||null);req.onerror=()=>reject(req.error);
    });
  }
  async function putReceipt(r,image,deletePhoto=false) {
    const db=await openDB();return new Promise((resolve,reject)=>{
      const tx=db.transaction(['receipts','photos'],'readwrite');
      tx.objectStore('receipts').put(r);
      if (deletePhoto) tx.objectStore('photos').delete(r.id);
      else if (image) tx.objectStore('photos').put({id:r.id,image});
      tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('Salvataggio non riuscito'));
    });
  }
  async function dropReceipt(id) {
    const db=await openDB();return new Promise((resolve,reject)=>{
      const tx=db.transaction(['receipts','photos'],'readwrite');
      tx.objectStore('receipts').delete(id);tx.objectStore('photos').delete(id);
      tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);
    });
  }
  const listPaid = () => [...(data?.contests||[]), ...(data?.archived||[])];
  function getContest(id) { return listPaid().find(c=>c.id===id); }
  function listSorted() { return receiptList.slice().sort((a,b)=>(b.purchaseDate+' '+(b.purchaseTime||'')).localeCompare(a.purchaseDate+' '+(a.purchaseTime||''))||String(b.savedAt||'').localeCompare(String(a.savedAt||''))); }
  function setMessage(msg,kind='') {const el=$('rcMessage');if(el){el.textContent=msg;el.className='rc-message '+kind;}}
  function setOcrStatus(msg){const el=$('rcOcrStatus');if(el)el.textContent=msg;}
  function css() {
    if($('rcStyles'))return;
    const style=document.createElement('style');style.id='rcStyles';style.textContent=`
#receiptsPanel[hidden],#resultsBar[hidden],#results[hidden],#rcRemovePhoto[hidden],#rcCropPanel[hidden],#rcDetailResults[hidden]{display:none!important}
#receiptsPanel{padding:10px 0 25px}.rc-card{background:#fff;border:1px solid #dfe8df;border-radius:17px;padding:17px;margin:12px 0;box-shadow:0 4px 16px #163a2010}.rc-card h3{margin:0 0 10px;font-size:19px;color:#234c38}.rc-intro{font-size:13px;color:#596e61;line-height:1.55}.rc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}.rc-grid .wide{grid-column:1/-1}.rc-grid label,.rc-label{display:block;font-weight:650;font-size:12px;color:#3c5a48;margin:5px 0}.rc-grid input,.rc-grid textarea,.rc-grid select,.rc-search{width:100%;border:1px solid #c8d8ca;border-radius:11px;padding:11px;background:white;color:#1c3025;font-size:15px;box-sizing:border-box}.rc-grid textarea{resize:vertical;min-height:84px;font-family:inherit;font-size:13px}.rc-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0}.rc-actions button,.rc-actions label{display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:10px;padding:10px 12px;border:1px solid #aac3b0;background:white;color:#215136;font-weight:750;font-size:13px;cursor:pointer}.rc-actions .rc-primary{background:#1b6140;color:white;border-color:#1b6140}.rc-actions button:disabled{opacity:.5;cursor:wait}.rc-actions .rc-danger{color:#a03939;border-color:#e5b7b7}.rc-file{position:absolute;left:-10000px;opacity:0;width:1px;height:1px}.rc-tip{border:1px solid #e4e6cc;background:#fdfdef;border-radius:10px;padding:10px 12px;margin:12px 0;font-size:12px;line-height:1.5;color:#575c39}.rc-message{font-size:13px;min-height:18px;color:#365b47;font-weight:600}.rc-message.error{color:#9e3535}.rc-photo{display:block;max-width:100%;max-height:300px;object-fit:contain;margin:9px auto;border-radius:10px;border:1px solid #dae4d8}.rc-photo[hidden]{display:none}.rc-choice{display:flex;gap:9px;align-items:flex-start;margin:8px 0;padding:10px 11px;background:#f5f8f4;border-radius:10px;font-size:13px;line-height:1.4}.rc-choice input{width:18px;height:18px;margin:1px 0 0;flex-shrink:0}.rc-choice small{display:block;color:#6b796e;margin-top:3px}.rc-choice .rc-checktext{min-width:0}.rc-muted{color:#647568;font-size:12px}.rc-matches{margin-top:7px;max-height:360px;overflow:auto}.rc-status{display:inline-flex;padding:4px 8px;border-radius:30px;font-size:11px;font-weight:700;background:#e8f5e8;color:#30673b}.rc-status.warn{background:#fff0d9;color:#875b15}.rc-status.gray{background:#eeeeee;color:#666}.rc-entry{border:1px solid #dde7dc;border-radius:13px;padding:13px;margin:10px 0;background:#fff}.rc-entry h4{margin:5px 0;font-size:16px;color:#294c37}.rc-entry p{margin:7px 0;font-size:13px}.rc-entry .rc-entries-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}.rc-entry button{border:1px solid #c4d5c6;background:white;padding:7px 9px;border-radius:8px;font-size:12px;color:#235338;font-weight:700}.rc-entry .rc-entries-actions button.danger{color:#aa3b3b;border-color:#e5bcbc}.rc-associated{border-top:1px dashed #dde6df;padding:7px 0;display:flex;gap:6px;align-items:flex-start;justify-content:space-between;font-size:12px}.rc-associated button{white-space:nowrap;flex-shrink:0}.rc-statline{margin:9px 0;color:#58665c;font-size:13px}.rc-checkbox-group{font-size:13px}.rc-detect{display:inline-block;font-size:11px;background:#edf1fb;color:#364f83;border-radius:7px;padding:3px 6px;margin-left:4px}.rc-heading{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.rc-heading small{color:#68786c}.rc-filter{max-width:100%;display:flex;gap:7px;flex-wrap:wrap;margin:9px 0}.rc-filter .rc-search{flex:2;min-width:130px}.rc-filter select{flex:1;min-width:140px;border-radius:10px;border:1px solid #bdcebf;background:#fff;padding:10px}.rc-placeholder{padding:18px;background:#f1f5f0;color:#58685a;border-radius:12px;text-align:center}.rc-smallbtn{background:transparent!important;border:0!important;text-decoration:underline;padding:4px!important;font-weight:600!important}.rc-previewstatus{margin-top:7px;font-size:12px;color:#37664a}.rc-footnote{font-size:12px;color:#617361;line-height:1.55}.rc-summary{font-weight:750;margin:10px 0 0;color:#2a5237}.rc-savedline{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.rc-savedline b{font-size:14px}.rc-selected{background:#ecf7ee}.rc-review{padding:11px 12px;border:1px solid #e8c78b;background:#fff9e9;border-radius:11px;margin:12px 0;font-size:13px;color:#64491c;line-height:1.55}.rc-review button{margin:5px 5px 5px 0;border:1px solid #d5ab72;border-radius:8px;background:#fff;padding:6px 10px;color:#67471c;font-weight:700;cursor:pointer}.rc-review strong{display:block}.rc-uncertain{border-color:#ce9656!important;background:#fffdf6!important}.rc-newhint{padding:9px;border-radius:9px;background:#edf7f0;font-size:12px;margin-top:7px}.rc-crop{border:1px solid #bacfbf;padding:12px;border-radius:12px;background:#f6faf5;margin:10px 0}.rc-crop-wrap{position:relative;max-width:560px;margin:9px auto;cursor:crosshair;touch-action:none;border:1px solid #c9d9c8;border-radius:7px;overflow:hidden}.rc-crop-wrap img{width:100%;height:auto;display:block;touch-action:none;user-select:none;-webkit-user-drag:none}.rc-crop-selection{pointer-events:none;position:absolute;border:3px dashed #1d7147;background:#30b45e34;box-sizing:border-box}.rc-detail-readings{border:1px solid #bed3c2;padding:12px;border-radius:10px;background:#f2faf3;margin:10px 0}.rc-detail-readings strong{display:block;color:#264c36;font-size:14px}.rc-detail-readings button{display:inline-block;margin:4px;padding:8px 12px;border:1px solid #9dbba7;border-radius:8px;background:#fff;color:#24563c;font-weight:750}.rc-detail-readings pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;font-size:11px}.rc-detail-readings p{font-size:12px;margin:6px 0}.rc-image-help{color:#4b6c56;font-size:12px;margin:4px 0 10px}
@media(max-width:510px){.rc-card{padding:12px}.rc-grid{grid-template-columns:1fr}.rc-grid .wide{grid-column:auto}.rc-actions button,.rc-actions label{flex-grow:1}.rc-associated{flex-direction:column}.rc-associated button{align-self:flex-end}}
`;document.head.appendChild(style);
  }
  function panelHTML() {return `
<div class="rc-heading"><div><h2 style="margin:0">🧾 I tuoi scontrini</h2><p class="rc-intro" style="margin:5px 0">Fotografa, controlla il testo e associa più concorsi allo stesso scontrino.</p></div><span class="rc-status">Archivio sul dispositivo</span></div>
<div class="rc-tip"><strong>Privato:</strong> foto, testi e dati vengono salvati in questo browser sul tuo dispositivo, non nel repository GitHub. L'OCR viene eseguito sul dispositivo ma al primo utilizzo scarica la libreria da un servizio esterno. <strong>Fai periodicamente un backup</strong>: se cancelli i dati del browser o cambi telefono, potresti perdere gli scontrini.</div>
<div class="rc-card" id="rcEditor"><h3 id="rcFormTitle">Aggiungi scontrino</h3>
<form id="rcForm" autocomplete="off">
<div class="rc-actions"><label for="rcImage">📷 Fotografa o scegli uno scontrino</label><input id="rcImage" class="rc-file" type="file" accept="image/*" capture="environment"><button type="button" id="rcOcr">🔍 Leggi testo dalla foto (OCR)</button><button type="button" id="rcExtract">✨ Estrai dati e suggerisci concorsi</button></div>
<img id="rcPreview" class="rc-photo" alt="Anteprima foto dello scontrino" hidden><div id="rcOcrStatus" class="rc-previewstatus" role="status" aria-live="polite"></div>
<div class="rc-actions"><button type="button" id="rcCropLaunch">✂️ Ritaglia ora/numero dalla foto</button><label for="rcDetailImage">📷 Fotografa soltanto ora e numero</label><input id="rcDetailImage" class="rc-file" type="file" accept="image/*" capture="environment"></div>
<div class="rc-image-help">Se la foto intera è difficile da leggere, ingrandisci la zona con data, ora e numero fiscale oppure fai un primo piano nitido. La foto principale resta salvata; il primo piano serve soltanto per la lettura.</div>
<div id="rcCropPanel" class="rc-crop" hidden><strong>Seleziona il pezzo di scontrino da leggere</strong><p class="rc-muted">Trascina un rettangolo intorno alla zona che contiene la data, l’ora o il numero documento. Puoi selezionare anche una zona alla volta. Se il testo è davvero minuscolo, il primo piano fotografico può dare un risultato migliore.</p><div id="rcCropWrap" class="rc-crop-wrap"><img id="rcCropImage" alt="Foto da ritagliare" draggable="false"><div id="rcCropSelection" class="rc-crop-selection" hidden></div></div><div class="rc-actions"><button type="button" id="rcCropRead" disabled class="rc-primary">🔎 Leggi la zona selezionata</button><button type="button" id="rcCropClose">Chiudi ritaglio</button></div></div>
<div id="rcDetailResults" class="rc-detail-readings" hidden aria-live="polite"></div>
<div class="rc-grid">
 <div><label for="rcDate">Data acquisto *</label><input id="rcDate" type="date" required></div>
 <div><label for="rcTime">Ora acquisto</label><input id="rcTime" type="time"></div>
 <div><label for="rcStore">Negozio</label><input id="rcStore" type="text" placeholder="Es. Iper Triscount"></div>
 <div><label for="rcNumber">Numero scontrino / documento</label><input id="rcNumber" type="text" placeholder="Come stampato sullo scontrino"></div>
 <div><label for="rcTotal">Totale (€)</label><input id="rcTotal" type="text" inputmode="decimal" placeholder="Es. 25,40"></div>
 <div><label for="rcPhotoInfo">Foto archiviata</label><input id="rcPhotoInfo" type="text" readonly placeholder="Nessuna foto ancora acquisita"></div>
 <div class="wide"><label for="rcProducts">Prodotti promozionati acquistati (uno per riga)</label><textarea id="rcProducts" rows="3" placeholder="Es. Aperol 70 cl&#10;Valdo Prosecco&#10;Tonno Consorcio"></textarea></div>
 <div class="wide"><label for="rcText">Testo letto dalla foto (modificabile prima del salvataggio)</label><textarea id="rcText" rows="4" placeholder="Premi Leggi testo oppure incolla qui i dati dello scontrino. Anche senza OCR puoi compilare i campi a mano."></textarea></div>
</div>
<div id="rcReview" class="rc-review wide" hidden aria-live="polite"></div>
<div class="rc-summary">Concorsi collegati a questo scontrino</div><div class="rc-muted">I suggerimenti non certificano la validità. Controlla prodotti, quantità, date, insegna e regolamento. È possibile scegliere più concorsi.</div>
<div id="rcSuggestions" class="rc-matches" aria-live="polite"></div>
<label class="rc-label" for="rcContestSearch">Aggiungi manualmente un concorso (cerca nome, marca o EAN)</label><input id="rcContestSearch" class="rc-search" type="search" placeholder="Cerca fra i concorsi Acquista e Vinci"><div id="rcManual" class="rc-matches"></div>
<div class="rc-actions"><button id="rcSave" type="submit" class="rc-primary">💾 Salva scontrino</button><button type="button" id="rcNew">Nuovo / Annulla</button><button type="button" id="rcRemovePhoto" hidden>Rimuovi foto</button></div><div id="rcMessage" class="rc-message" role="status" aria-live="polite"></div>
</form></div>
<div class="rc-card"><div class="rc-heading"><h3 style="margin:0">Registro scontrini</h3><span id="rcCount" class="rc-muted"></span></div>
<div class="rc-filter"><input type="search" class="rc-search" id="rcFilterSearch" placeholder="Cerca negozio, prodotto o concorso"><select id="rcStatusFilter" aria-label="Filtra scontrini"><option value="current">Da giocare / da associare</option><option value="played">Giocati</option><option value="expired">Scaduti / archivio</option><option value="all">Tutti</option></select></div>
<div class="rc-actions"><button type="button" id="rcExport">⬇️ Esporta registro e foto</button><label for="rcImport">⬆️ Importa backup</label><input class="rc-file" type="file" id="rcImport" accept="application/json,.json"></div>
<div class="rc-footnote">Il backup contiene le foto, se presenti, e può essere grande. Conservalo in un luogo privato; non caricarlo in chat o su siti pubblici. La cancellazione di uno scontrino elimina anche la sua foto dal telefono.</div>
<div id="rcList" aria-live="polite"></div></div>`;}
  function isoDate(str) {
    const s=String(str||'').trim(); const m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/);let y,mo,day;
    if(m){day=+m[1];mo=+m[2];y=+m[3];if(y<100)y+=y>70?1900:2000;}
    else{const x=s.match(/^(20\d{2})[\/.\-](\d{2})[\/.\-](\d{2})$/);if(!x)return null;y=+x[1];mo=+x[2];day=+x[3];}
    const d=new Date(Date.UTC(y,mo-1,day));return d.getUTCFullYear()===y&&d.getUTCMonth()+1===mo&&d.getUTCDate()===day&&y>=2020&&y<=2040 ? [y,String(mo).padStart(2,'0'),String(day).padStart(2,'0')].join('-') : null;
  }
  /* Riconosce date, orari e numeri fiscali senza scambiare intestazioni e prezzi per dati dello scontrino. */
  function receiptTimeCandidates(lines, dateLines) {
    const found=new Map();
    const rx=/(^|[^\d])([01]?\d|2[0-3])([:.])([0-5]\d)(?!\d)/g;
    for (let i=0;i<lines.length;i++) {
      const line=lines[i];
      const before=(lines[i-1]||'');
      const labeled=/\b(?:ORA|ORE|TIME|HOUR|HR)\s*[:=\-]?\s*(?:[01]?\d|2[0-3])\s*[:.]\s*[0-5]\d\b/i.test(line);
      const dateSame=dateLines.includes(i);
      const nearDate=dateLines.some(j=>Math.abs(i-j)<=2);
      const header=/\b(?:DATA|ORA|ORE|DOCUMENTO\s+COMMERCIALE)\b/i.test(before);
      const opening=/\b(?:ORARIO|APERTURA|CHIUSURA|NEGOZIO\s+APERTO|LUN\s*[-/]\s*SAB|LUNEDI|DOMENICA|SERVIZIO\s+CLIENTI|TEL(?:EFONO)?|ASSISTENZA|PAGAMENTO|TRANSAZIONE|AUTORIZZAZIONE|CONTATTI|POS)\b/i.test(line);
      const money=/\b(?:TOTALE|IMPORTO|PREZZO|SCONTO|RISPARMIO|RESTO|PAGATO|EUR|EURO|IVA|ARTICOLO|PRODOTTO|COSTO)\b/i.test(line);
      let m;
      while((m=rx.exec(line))) {
        const h=Number(m[2]),mi=Number(m[4]);
        if(h>=24||mi>=60)continue;
        const v=String(h).padStart(2,'0')+':'+m[4];
        /* Un importo 19.30, isolato fra i prodotti, NON e' un orario. */
        if(m[3]==='.'&&!labeled&&!nearDate&&!header)continue;
        let score=15+(m[3]===':'?12:0)+(labeled?85:0)+(dateSame?75:0)+(nearDate&&!dateSame?42:0)+(header?18:0);
        if(opening)score-=95;
        if(money&&!labeled&&!dateSame)score-=70;
        if(/\b(?:DALLE|ALLE)\b/i.test(line)&&!dateSame&&!labeled)score-=40;
        if(score<=0)continue;
        const reason=labeled?'Vicino alla dicitura Ora':dateSame?'Accanto alla data':nearDate?'Vicino alla data':'Orario nel testo';
        if(!found.has(v)||found.get(v).score<score)found.set(v,{value:v,score,reason});
      }
    }
    return [...found.values()].sort((a,b)=>b.score-a.score||a.value.localeCompare(b.value));
  }
  function receiptNumberCandidates(lines) {
    const found=new Map();
    const add=(raw,score,reason)=>{
      const v=String(raw||'').trim().replace(/\s*[-/]\s*/g,'-').replace(/\s+/g,' ');
      if(!/\d/.test(v)||v.length>26||v.length<1)return;
      /* Escludere date, ore, partite IVA, telefoni e codici EAN. */
      if(/^(?:\d{1,2}[\/.\-]){2}\d{2,4}$/.test(v)||/^\d{1,2}[:.]\d{2}$/.test(v))return;
      if(/^\d{11,}$/.test(v)||/\b(?:COMMERCIALE|DOCUMENTO|SCONTRINO)\b/i.test(v))return;
      if(!found.has(v)||found.get(v).score<score)found.set(v,{value:v,score,reason});
    };
    const code='(\\d{1,9}(?:\\s*[-/]\\s*\\d{1,12}|\\s+\\d{1,9})?|[A-Z]{1,3}[-/]\\d{1,12})';
    const pats=[
      [new RegExp('\\b(?:DOCUMENTO|SCONTRINO|DOC\\.?)(?:\\s+COMMERCIALE)?\\s+(?:N(?:UMERO)?\\s*[\\u00b0\\u00ba.]?|NR\\.?|NUM(?:ERO)?\\.?|#)\\s*[:=\\-]?\\s*'+code,'gi'),115,'Numero documento esplicito'],
      [new RegExp('\\b(?:NUM(?:ERO)?\\s+(?:DOC(?:UMENTO)?|SCONTRINO)|N\\.?\\s*(?:DOC(?:UMENTO)?|SCONTRINO))\\s*[:=\\-]?\\s*'+code,'gi'),105,'Numero documento esplicito'],
      [new RegExp('\\b(?:RT|REGISTRATORE)\\s*[:#-]?\\s*(?:N[\\u00b0\\u00ba.]?\\s*)?'+code,'gi'),35,'Riferimento registratore (non necessariamente scontrino)'],
      [new RegExp('(?:^|\\s)(?:N[\\u00b0\\u00ba.]|NR\\.?|NUM(?:ERO)?\\.?|#)\\s*[:=\\-]?\\s*'+code,'gi'),0,'Numero vicino alla dicitura fiscale']
    ];
    for(let i=0;i<lines.length;i++){
      const line=lines[i];
      const context=lines.slice(Math.max(0,i-3),i+1).join(' ');
      const fiscal=/\b(?:DOCUMENTO|SCONTRINO|COMMERCIALE|FISCALE|REGISTRATORE|RT)\b/i.test(context);
      const bad=/\b(?:P\.?(?:IVA)|PARTITA\s+IVA|TELEFONO|CELLULARE|FAX|CASSA\s*N|CLIENTE\s*N|ARTICOLO\s*N|PUNTI\s*N|CARTA\s*N)\b/i.test(line);
      for(let pi=0;pi<pats.length;pi++){
        const [rx,base,reason]=pats[pi];rx.lastIndex=0;let m;
        while((m=rx.exec(line))){
          const score=base||(fiscal?75:25);
          if(bad)continue;
          add(m[1],score,reason);
        }
      }
    }
    for (let i=0;i<lines.length-1;i++) {
      const label=lines[i].toUpperCase();
      const next=lines[i+1].trim();
      const hasFiscalLabel=/(?:\b(?:NUM(?:ERO)?|N[°º.]?|NR\.?)\s*(?:DOCUMENTO|DOC\.?|SCONTRINO)|\b(?:DOCUMENTO|DOC\.?|SCONTRINO)\s*(?:COMM(?:ERCIALE)?\s*)?(?:N[°º.]?|NUM(?:ERO)?|NR\.?))/i.test(label);
      if(!hasFiscalLabel)continue;
      const match=next.match(/^\s*(\d{1,7}(?:\s*[-/]\s*\d{1,10}){0,2})\s*$/);
      if(match)add(match[1],93,'Numero nella riga sotto l’intestazione fiscale');
    }
    return [...found.values()].sort((a,b)=>b.score-a.score||a.value.localeCompare(b.value));
  }
  function parseText(raw) {
    const lines=String(raw||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    let date=null,time='',number='',total='',store='';
    const dateLines=[];
    for(let i=0;i<lines.length;i++){
      const matches=lines[i].match(/\b(?:20\d{2}[-\/.]\d{1,2}[-\/.]\d{1,2}|\d{1,2}[-\/.]\d{1,2}[-\/.](?:20)?\d{2})\b/g)||[];
      for(const m of matches){const v=isoDate(m);if(v){dateLines.push(i);if(!date)date=v;break;}}
    }
    const timeCandidates=receiptTimeCandidates(lines,dateLines);
    const numberCandidates=receiptNumberCandidates(lines);
    /* Se due letture sono plausibili, chiediamo all'utente invece di indovinare. */
    if(timeCandidates.length&&timeCandidates[0].score>=62&&
       (timeCandidates.length===1||timeCandidates.filter(x=>x.score>=70).length===1))time=timeCandidates[0].value;
    if(numberCandidates.length&&numberCandidates[0].score>=90&&
       (numberCandidates.length===1||numberCandidates[0].score-numberCandidates[1].score>=20))number=numberCandidates[0].value;
    const amt=/\b(?:\d{1,3}(?:[.\s]\d{3})*,\d{2}|\d+[.,]\d{2})\b/g;
    for(const line of lines.slice().reverse()){
      if(/\b(?:SUBTOTALE|TOTALE\s*IVA|TOTALE\s*SCONTO|RISPARMIO)\b/i.test(line))continue;
      if(/(?:TOT(?:ALE|\.)?|PAGATO|DA\s*PAGARE|IMPORTO\s*TOTALE|TOTALE\s*EURO)/i.test(line)){
        const vals=line.match(amt);if(vals?.length){total=vals[vals.length-1].replace(/\s/g,'');break;}
      }
    }
    const known=['IPER TRISCOUNT','CONAD','COOP','ESSELUNGA','CARREFOUR','LIDL','EUROSPIN','TIGOTA','ACQUA E SAPONE','ACQUA & SAPONE','MD','PENNY','ALDI','IPERAL','BASKO','BENNET','FAMILA','CRAI','DESPAR','PAM','TIGROS','RISPARMIO CASA'];
    const top=norm(lines.slice(0,14).join(' '));const merchant=known.find(t=>new RegExp('(?:^| )'+norm(t)+'(?: |$)').test(top));if(merchant)store=merchant;
    const products=lines.filter(x=>x.length>=5&&x.length<=75&&/[A-Za-z\u00c0-\u00ff]{3}/.test(x)&&!/(?:\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b|\bIPER\s+TRISCOUNT\b)/i.test(x)&&!/P[\.\s]*IVA|PARTITA|C\.?\s*FISCALE|\bCASSA\b|\bORA\b|\bTOTALE\b|\bIMPORTO\b|\bPAGATO\b|\bPAGAMENTO\b|\bCARTA\b|\bRESTO\b|\bBANCOMAT\b|\bCONTANTI\b|\bCREDITO\b|DOCUMENTO|SCONTRINO|FISCALE|RIFERIMENTO|\bPUNTO VENDITA\b|\bARRIVEDERCI\b|\bGRAZIE\b/i.test(x)).slice(0,42);
    const warnings=[];
    if(!date)warnings.push('Data non riconosciuta: verificala sulla foto.');
    if(!time)warnings.push(timeCandidates.length?'Ora incerta: scegli un orario tra quelli letti.':'Ora non riconosciuta: inseriscila a mano.');
    if(!number)warnings.push(numberCandidates.length?'Numero incerto: scegli il numero stampato sul documento.':'Numero non riconosciuto: cerca il numero fiscale, non la scritta DOCUMENTO COMMERCIALE.');
    return {date,time,number,total,store,products:products.filter(x=>!store||norm(x)!==norm(store)).join('\n'),timeCandidates,numberCandidates,warnings};
  }
  function receiptText(){return [$('rcProducts')?.value||'', $('rcText')?.value||''].join(' ');}
  function hasTerm(text,word){const w=norm(word);return w.length>=4&&(' '+text+' ').includes(' '+w+' ');}
  const skipTerms=new Set(['CONCORSO','VINCI','VINCERE','GIOCA','PRODOTTI','PRODOTTO','ADESIONE','ADERENTI','ITALIA','SUPERMERCATI','ACQUISTA','PREMIO','PREMI','TUTTI','FINALE','NATALE','SCOPRI','VIVI','SPECIAL','PACK','GRATIS','REGALO','FESTA','NOVEMBRE','DICEMBRE','SPESA','GUSTA','ORA','DEL','PER','CON','FATTORE','SENZA','UN','UNA']);
  function guessMatches() {
    const text=norm(receiptText());const date=$('rcDate').value;const results=[];
    if(text.length<4)return [];
    for(const c of listPaid()){
      if(date&&((c.start&&date<c.start)||(c.end&&date>c.end)))continue;
      let score=0, reasons=[];
      const items=(data?.products||[]).filter(p=>p.contestId===c.id);
      for(const p of items){
        const barcode=String(p.format||'').match(/(?:^|\D)(\d{8,14})(?!\d)/g)||[];
        for(const raw of barcode){const code=raw.replace(/\D/g,'');if(code.length>=8&&text.includes(code)){score+=11;reasons.push('EAN '+code);}}
        const words=norm(p.product).split(' ').filter(x=>x.length>=5&&!skipTerms.has(x)&&!/^\d+$/.test(x));
        const hit=words.filter(w=>hasTerm(text,w));
        if(hit.length>=2){score+=4;reasons.push('Prodotto '+hit.slice(0,3).join(' '));}
        else if(hit.length===1&&hit[0].length>=7){score+=2;reasons.push('Prodotto '+hit[0]);}
      }
      const brand=norm(c.name.split(/\s[-–:]\s/)[0]).split(' ').filter(w=>w.length>=5&&!skipTerms.has(w));
      const found=brand.filter(w=>hasTerm(text,w));
      if(found.length){score+=found.length>=2?5:3;reasons.push('Marca '+found.join(' '));}
      if(score>=3)results.push({c,score,reason:[...new Set(reasons)].slice(0,2).join(', ')});
    }
    return results.sort((a,b)=>b.score-a.score||(a.c.end||'').localeCompare(b.c.end||'')).slice(0,15);
  }
  function suggestNow() {suggestions=guessMatches();renderAssociations();}
  function fmtContest(c){return c?c.name:'Concorso non più presente nella Master List';}
  function candidateUI(c,reason='') {
    const checked=selected.has(c.id);const s=selected.get(c.id);const date=$('rcDate').value;
    const inTime= !date||(!c.start||date>=c.start)&&(!c.end||date<=c.end);
    return `<label class="rc-choice ${checked?'rc-selected':''}"><input type="checkbox" data-rc-match="${esc(c.id)}" ${checked?'checked':''}><span class="rc-checktext"><strong>${esc(c.name)}</strong>${reason?`<span class="rc-detect">${esc(reason)}</span>`:''}<small>Acquisti: ${pretty(c.start)}–${pretty(c.end)}${!inTime?' · ATTENZIONE: data scontrino fuori periodo':''}. ${checked&&s?.played?'Già segnato come giocato.':''}</small></span></label>`;
  }
  function renderAssociations(){
    let matches=[...selected.keys()].map(id=>getContest(id)).filter(Boolean);
    const other=suggestions.map(x=>x.c).filter(c=>!selected.has(c.id));
    const chosen=matches.map(c=>candidateUI(c,'Selezionato')).join('');
    const recommended=other.length?`<div class="rc-muted" style="margin:10px 0 6px">Possibili corrispondenze dall'immagine (${other.length}) — verifica e seleziona:</div>`+other.map(c=>candidateUI(c,suggestions.find(x=>x.c.id===c.id)?.reason)).join(''):'<p class="rc-muted">Nessun suggerimento automatico. Puoi cercare il concorso manualmente qui sotto.</p>';
    $('rcSuggestions').innerHTML=(matches.length?'<div class="rc-muted">Concorsi scelti:</div>'+chosen:'')+recommended;
    renderManual();
  }
  function renderManual(){const v=norm($('rcContestSearch').value); if(!v){$('rcManual').innerHTML='';return;}
    const terms=v.split(' ').filter(Boolean);
    const r=listPaid().filter(c=>terms.every(t=>norm([c.name,c.products,c.id].join(' ')).includes(t))).filter(c=>!selected.has(c.id)).slice(0,12);
    $('rcManual').innerHTML=r.length?r.map(c=>candidateUI(c)).join(''):'<p class="rc-muted">Nessun concorso trovato. Prova il nome della marca.</p>';
  }
  function allKnownMatches(r){return (r.matches||[]).map(m=>{const c=getContest(m.id);return {...m,name:c?.name||m.name||m.id,end:c?.end||m.end||'',playEnd:c?.playEnd||m.playEnd||''};});}
  function matchExpired(m){return !!(m.playEnd||m.end)&&(m.playEnd||m.end)<todayISO();}
  function statusOf(r){
    const links=allKnownMatches(r);if(!links.length)return 'unlinked';
    const open=links.filter(m=>!m.played&&!matchExpired(m));
    if(open.length)return 'pending';
    if(links.every(m=>matchExpired(m)))return 'expired';
    if(links.some(m=>m.played))return 'played';
    return 'expired';
  }
  function statusLabel(v){return ({pending:'Da giocare',played:'Giocato',expired:'Scaduto / archivio',unlinked:'Da associare'})[v]||'Da verificare';}
  function formatMoney(v){return String(v||'').replace(/\./g,'').replace(',', '.');}
  function metaFromForm(){
    const purchaseDate=$('rcDate').value; if(!purchaseDate)throw Error('Indica la data dello scontrino.');
    const total=cleanAmount($('rcTotal').value);if(total&& !/^\d{1,6}(?:[.,]\d{1,2})?$/.test(total.replace(/\.(?=\d{3}\b)/g,'')))throw Error('Controlla il totale: usa ad esempio 25,40.');
    const matches=[...selected.entries()].map(([id,x])=>{const c=getContest(id);return {id,name:c?.name||x.name||id,end:c?.end||x.end||'',playEnd:c?.playEnd||x.playEnd||'',played:!!x.played};});
    return {purchaseDate,purchaseTime:$('rcTime').value||'',store:$('rcStore').value.trim().slice(0,150),number:$('rcNumber').value.trim().slice(0,80),total:total.slice(0,25),products:$('rcProducts').value.trim().slice(0,15000),rawText:$('rcText').value.trim().slice(0,40000),matches};
  }
  function isDuplicate(x,id){const key=o=>[o.purchaseDate,o.purchaseTime||'',norm(o.store),norm(o.number),cleanAmount(o.total)].join('|');
    return receiptList.some(r=>r.id!==id&&r.purchaseDate===x.purchaseDate&&((x.number&&norm(r.number)===norm(x.number)&&norm(r.store)===norm(x.store))||(x.purchaseTime&&r.purchaseTime===x.purchaseTime&&norm(r.store)===norm(x.store)&&cleanAmount(r.total)===cleanAmount(x.total))));
  }
  async function saveForm(event){if(event)event.preventDefault();if(saveBusy)return;saveBusy=true;$('rcSave').disabled=true;
    try{
      const meta=metaFromForm(); if(isDuplicate(meta,editingId)&&!confirm('Esiste già uno scontrino con questi dati. Vuoi salvare comunque un altro documento?'))return;
      const existing=receiptList.find(r=>r.id===editingId);
      const id=editingId||('S'+Date.now().toString(36)+Math.random().toString(36).slice(2,7));
      const entry={...meta,id,savedAt:existing?.savedAt||new Date().toISOString(),updatedAt:new Date().toISOString(),hasPhoto:!!photoBlob||!!(savedPhotoId&&!removePhotoRequested)};
      await putReceipt(entry,photoBlob,removePhotoRequested);
      await refresh();clearForm();setMessage('Scontrino salvato in questo dispositivo. Foto e dati non sono stati inviati online.','ok');
      renderRegister();
    }catch(e){setMessage('Impossibile salvare: '+(e.message||e),'error');}finally{saveBusy=false;$('rcSave').disabled=false;}
  }
  let removePhotoRequested=false;
  function releasePhoto(){if(photoUrl){URL.revokeObjectURL(photoUrl);photoUrl=null;}photoBlob=null;}
  function preview(blob){if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null;
    const img=$('rcPreview');if(blob){photoUrl=URL.createObjectURL(blob);img.src=photoUrl;img.hidden=false;$('rcPhotoInfo').value='Foto pronta ('+Math.round(blob.size/1024)+' KB)';}
    else{img.hidden=true;img.removeAttribute('src');$('rcPhotoInfo').value='Nessuna foto';}
    $('rcRemovePhoto').hidden=!blob&&!savedPhotoId;
  }
  function clearForm(){closeCrop();$('rcDetailResults').hidden=true;$('rcDetailResults').innerHTML='';editingId=null;savedPhotoId=null;removePhotoRequested=false;releasePhoto();selected.clear();suggestions=[];suggestionText='';
    $('rcForm').reset();$('rcFormTitle').textContent='Aggiungi scontrino';$('rcDate').value='';$('rcTime').value='';$('rcContestSearch').value='';setOcrStatus('');const review=$('rcReview');if(review){review.hidden=true;review.innerHTML='';}for(const id of ['rcTime','rcNumber']){$(id).classList.remove('rc-uncertain');delete $(id).dataset.manualCorrected;}preview(null);renderAssociations();
  }
  async function imageFromFile(file){
    if(!file?.type?.startsWith('image/'))throw Error('Seleziona un’immagine valida (JPG, PNG o HEIC supportato dal dispositivo).');
    if(file.size>35*1024*1024)throw Error('Immagine troppo grande: usa una foto sotto 35 MB.');
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();
      /* Le foto lunghe non vanno appiattite a 1900 px d'altezza: cifre fiscali illeggibili. */
      const W=img.naturalWidth,H=img.naturalHeight;
      const ratio=Math.min(1,1900/W,5300/H,Math.sqrt(7000000/(W*H)));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Impossibile comprimere la foto.')),'image/jpeg',.88));
    }finally{URL.revokeObjectURL(url);}
  }
  async function photoChanged(event){const f=event.target.files?.[0];event.target.value='';if(!f)return;
    try{setMessage('');closeCrop();$('rcDetailResults').hidden=true;setOcrStatus('Ottimizzo la foto per conservarla sul telefono...');const b=await imageFromFile(f);photoBlob=b;savedPhotoId=null;removePhotoRequested=false;preview(b);setOcrStatus('Foto pronta. Premi «Leggi testo» per il riconoscimento automatico, oppure compila i campi a mano.');}
    catch(e){setOcrStatus('Errore foto: '+(e.message||e));}
  }
  /* Secondo livello OCR: ingrandimento di una zona dello scontrino o primo piano fotografico.
     Il primo piano non rimpiazza la foto originale e non viene caricato sul server. */
  function closeCrop(){
    const pane=$('rcCropPanel');if(pane)pane.hidden=true;
    if(cropObjectURL){URL.revokeObjectURL(cropObjectURL);cropObjectURL=null;}
    cropRect=null;cropDrag=null;cropImageBlob=null;
    const selection=$('rcCropSelection');if(selection)selection.hidden=true;
    const btn=$('rcCropRead');if(btn)btn.disabled=true;
    const image=$('rcCropImage');if(image)image.removeAttribute('src');
  }
  async function launchCrop(){
    const blob=photoBlob||(savedPhotoId?await getPhoto(savedPhotoId):null);
    if(!blob){setOcrStatus('Prima fotografa o apri uno scontrino con foto salvata.');return;}
    closeCrop();cropImageBlob=blob;
    cropObjectURL=URL.createObjectURL(blob);
    const image=$('rcCropImage');image.src=cropObjectURL;
    $('rcCropPanel').hidden=false;
    try{await image.decode();}catch(e){closeCrop();setOcrStatus('Non riesco ad aprire la foto per il ritaglio.');return;}
    $('rcCropPanel').scrollIntoView({behavior:'smooth',block:'start'});
  }
  function positionOnImage(e){
    const bounds=$('rcCropImage').getBoundingClientRect();
    if(!bounds.width||!bounds.height)return null;
    const x=Math.max(0,Math.min(1,(e.clientX-bounds.left)/bounds.width));
    const y=Math.max(0,Math.min(1,(e.clientY-bounds.top)/bounds.height));
    return {x,y};
  }
  function drawCropBox(){
    const area=$('rcCropSelection');
    if(!cropRect){area.hidden=true;return;}
    const r=cropRect;
    area.hidden=false;area.style.left=(r.x*100)+'%';area.style.top=(r.y*100)+'%';
    area.style.width=(r.w*100)+'%';area.style.height=(r.h*100)+'%';
  }
  function cropPointerDown(e){
    if(!cropImageBlob||e.button!==0)return;
    e.preventDefault();const p=positionOnImage(e);if(!p)return;
    cropDrag=p;cropRect=null;$('rcCropRead').disabled=true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function cropPointerMove(e){
    if(!cropDrag)return;
    e.preventDefault();const p=positionOnImage(e);if(!p)return;
    cropRect={x:Math.min(cropDrag.x,p.x),y:Math.min(cropDrag.y,p.y),w:Math.abs(cropDrag.x-p.x),h:Math.abs(cropDrag.y-p.y)};
    drawCropBox();
  }
  function cropPointerUp(e){
    if(!cropDrag)return;
    cropPointerMove(e);cropDrag=null;
    const okay=!!cropRect&&cropRect.w>=0.02&&cropRect.h>=0.01;
    if(!okay)cropRect=null;drawCropBox();$('rcCropRead').disabled=!okay;
  }
  async function photoToCanvas(blob,region=null){
    const url=URL.createObjectURL(blob);
    try{
      const image=new Image();image.src=url;await image.decode();
      const rect=region||{x:0,y:0,w:1,h:1};
      const sx=Math.max(0,Math.floor(rect.x*image.naturalWidth));
      const sy=Math.max(0,Math.floor(rect.y*image.naturalHeight));
      const sw=Math.max(1,Math.min(image.naturalWidth-sx,Math.round(rect.w*image.naturalWidth)));
      const sh=Math.max(1,Math.min(image.naturalHeight-sy,Math.round(rect.h*image.naturalHeight)));
      const scale=Math.min(4,Math.max(1,1350/sw),2000/sw,2800/sh,Math.sqrt(4200000/(sw*sh)));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
      const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
      return canvas;
    }finally{URL.revokeObjectURL(url);}
  }
  function highContrast(canvas){
    const out=document.createElement('canvas');out.width=canvas.width;out.height=canvas.height;
    const ctx=out.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0);
    const image=ctx.getImageData(0,0,out.width,out.height);const pixels=image.data;
    for(let i=0;i<pixels.length;i+=4){
      const gray=pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114;
      const v=Math.max(0,Math.min(255,(gray-170)*1.55+170));
      pixels[i]=pixels[i+1]=pixels[i+2]=v;
    }
    ctx.putImageData(image,0,0);return out;
  }
  function detailOptions(texts){
    const candTime=new Map(),candNumber=new Map();
    for(const raw of texts){const p=parseText(raw);
      for(const x of p.timeCandidates){if(!candTime.has(x.value)||candTime.get(x.value).score<x.score)candTime.set(x.value,x);}
      for(const x of p.numberCandidates){if(!candNumber.has(x.value)||candNumber.get(x.value).score<x.score)candNumber.set(x.value,x);}
    }
    const section=(kind,title,m)=>{
      const options=[...m.values()].sort((a,b)=>b.score-a.score).slice(0,8);
      return `<div><strong>${esc(title)}</strong>${options.length?options.map(x=>`<button type="button" data-rc-pick="${kind}" data-value="${esc(x.value)}">${esc(x.value)}</button>`).join(''):'<p>Non riconosciuto. Inseriscilo a mano controllando la foto.</p>'}</div>`;
    };
    $('rcDetailResults').hidden=false;
    $('rcDetailResults').innerHTML='<p><b>Lettura ravvicinata:</b> scegli i valori che corrispondono alla stampa. I pulsanti non modificano lo scontrino finché non li tocchi.</p>'+
       section('time','Ora letta',candTime)+section('number','Numero fiscale letto',candNumber)+
       `<details><summary>Mostra il testo riconosciuto nella zona</summary><pre>${esc(texts.join('\n--- secondo controllo ---\n').slice(0,2500))}</pre></details>`;
  }
  async function runDetailOCR(blob,region=null){
    if(ocrBusy)return;
    ocrBusy=true;$('rcOcr').disabled=true;$('rcCropRead').disabled=true;
    let worker;
    try{
      setOcrStatus('Preparo l’ingrandimento del dettaglio...');
      const input=await photoToCanvas(blob,region);
      const T=await loadOCR();
      worker=await T.createWorker('ita',1,{logger:m=>{
        if(m.status==='recognizing text'&&Number.isFinite(m.progress))setOcrStatus('Lettura dettaglio: '+Math.round(100*m.progress)+'%');
      }});
      try{await worker.setParameters({tessedit_pageseg_mode:6,preserve_interword_spaces:'1'});}catch(e){}
      const one=await worker.recognize(input);
      const t1=String(one?.data?.text||'').trim();
      const texts=t1?[t1]:[];
      /* Sul dettaglio ripetere sempre con contrasto diverso: anche un valore plausibile può essere sbagliato. */
      setOcrStatus('Secondo controllo della stessa zona, con più contrasto...');
      const two=await worker.recognize(highContrast(input));
      const t2=String(two?.data?.text||'').trim();if(t2&&t2!==t1)texts.push(t2);
      if(!texts.length)throw Error('Non riesco a leggere questa zona: fai un primo piano più nitido.');
      detailOptions(texts);
      const words=texts.join(' ').slice(0,1700);
      const raw=$('rcText').value;
      if(words&&!raw.includes(words)&&raw.length+words.length<35000)$('rcText').value=(raw?raw+'\n':'')+'[DETTAGLIO OCR]\n'+words;
      setOcrStatus('Zona letta. Scegli l’ora e il numero dai pulsanti, oppure inseriscili manualmente.');
      $('rcDetailResults').scrollIntoView({behavior:'smooth',block:'nearest'});
    }catch(e){setOcrStatus('Lettura del dettaglio non riuscita: '+(e.message||e)+'. Puoi compilare ora e numero manualmente.');}
    finally{if(worker)try{await worker.terminate();}catch(e){}ocrBusy=false;$('rcOcr').disabled=false;$('rcCropRead').disabled=!cropRect;}
  }
  async function croppedOCR(){if(!cropImageBlob||!cropRect)return;await runDetailOCR(cropImageBlob,cropRect);}
  async function detailPhotoChanged(event){
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    if(!file.type.startsWith('image/')){setOcrStatus('Serve una fotografia in JPG o PNG.');return;}
    if(file.size>35*1024*1024){setOcrStatus('Immagine troppo grande: riprova con una foto più piccola.');return;}
    await runDetailOCR(file);
  }
  let ocrScriptPromise;
  function loadOCR(){if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);
    if(!ocrScriptPromise)ocrScriptPromise=new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src=CDNV5;s.async=true;s.referrerPolicy='no-referrer';
      s.onload=()=>window.Tesseract?.createWorker?resolve(window.Tesseract):reject(Error('Libreria OCR non disponibile.'));
      s.onerror=()=>reject(Error('Impossibile caricare la libreria OCR. Controlla la connessione.'));
      document.head.appendChild(s);
    }).catch(e=>{ocrScriptPromise=null;throw e;});
    return ocrScriptPromise;
  }
  async function runOCR(){if(ocrBusy)return; const img=photoBlob||(savedPhotoId?await getPhoto(savedPhotoId):null);
    if(!img){setOcrStatus('Prima fotografa o scegli lo scontrino.');return;}ocrBusy=true;$('rcOcr').disabled=true;let worker;
    try{
      setOcrStatus('Carico l’OCR in italiano sul dispositivo (la prima volta richiede internet)...');
      const lib=await loadOCR();
      worker=await lib.createWorker('ita',1,{logger:m=>{
        if(m.status==='recognizing text'&&Number.isFinite(m.progress))setOcrStatus('Leggo il testo: '+Math.round(100*m.progress)+'%');
        else if(m.status)setOcrStatus('OCR: '+String(m.status));
      }});
      const result=await worker.recognize(img);const text=String(result?.data?.text||'').trim();
      if(!text)throw Error('Nessuna scritta riconosciuta. Prova una foto più nitida o inserisci i dati manualmente.');
      $('rcText').value=text;
      applyExtraction();setOcrStatus('Testo riconosciuto. Controlla e correggi tutti i campi prima di salvare.');
    }catch(e){setOcrStatus('OCR non riuscito: '+(e.message||e)+'. Puoi compilare tutto manualmente.');}
    finally{if(worker)try{await worker.terminate()}catch(_){ }ocrBusy=false;$('rcOcr').disabled=false;}
  }
  function renderExtractionReview(p){
    const el=$('rcReview');if(!el)return;
    const choices=(key,caption,list,current)=>{
      const opts=(list||[]).slice(0,6).map(x=>`<button type="button" data-rc-pick="${key}" data-value="${esc(x.value)}" title="${esc(x.reason)}">${esc(x.value)}${x.value===current?' ✓':''}</button>`).join('');
      return `<div><strong>${esc(caption)} — controlla la foto</strong>`+(opts?'Valori letti (scegli quello stampato): '+opts:'Non riconosciuto in modo affidabile. Scrivilo guardando la foto.')+'</div>';
    };
    el.hidden=false;
    el.innerHTML=choices('time','Ora',p.timeCandidates,p.time)+'<div style="margin-top:9px"></div>'+choices('number','Numero documento',p.numberCandidates,p.number);
    for(const [id,val] of [['rcTime',p.time],['rcNumber',p.number]])$(id).classList.toggle('rc-uncertain',!val&&!$(id).dataset.manualCorrected);
  }
  function applyExtraction(){const p=parseText($('rcText').value);const map=[['rcDate','date'],['rcTime','time'],['rcStore','store'],['rcNumber','number'],['rcTotal','total'],['rcProducts','products']];
    for(const [el,k] of map){if(p[k]&&(!$(el).dataset.manualCorrected||!$(el).value)){$(el).value=p[k];}
      else if((k==='time'||k==='number')&&!editingId&&!$(el).dataset.manualCorrected){$(el).value='';}}
    renderExtractionReview(p);suggestNow();
    setMessage(p.warnings.length?'OCR: '+p.warnings.join(' ')+' Puoi scegliere i valori proposti qui sopra.':'Dati estratti: controlla sempre la foto e il regolamento.');
  }
  function matchesChanged(e){const input=e.target.closest('[data-rc-match]');if(!input)return;const id=input.dataset.rcMatch;
    if(input.checked){const c=getContest(id);const old=selected.get(id)||{};selected.set(id,{...old,name:c?.name||id,end:c?.end||'',playEnd:c?.playEnd||'',played:!!old.played});}
    else selected.delete(id);
    renderAssociations();
  }
  async function refresh(){receiptList=await getAllReceipts();ready=true;const el=$('tabCountReceipts');if(el)el.textContent=receiptList.filter(r=>['pending','unlinked'].includes(statusOf(r))).length;}
  function renderRegister(){if(!ready){$('rcList').innerHTML='<div class="rc-placeholder">Apro il registro locale...</div>';return;}
    const filter=$('rcStatusFilter').value;const query=norm($('rcFilterSearch').value);const rows=listSorted().filter(r=>{
      const s=statusOf(r);const f=filter==='all'||(filter==='current'?['pending','unlinked'].includes(s):filter===s);
      const inText=!query||norm([r.store,r.number,r.products,r.rawText,...allKnownMatches(r).map(x=>x.name)].join(' ')).includes(query);return f&&inText;
    });
    $('rcCount').textContent=receiptList.length+' totali · '+receiptList.filter(r=>statusOf(r)==='pending').length+' da giocare';
    $('rcList').innerHTML=rows.length?rows.map(r=>{
      const s=statusOf(r);const matches=allKnownMatches(r);
      return `<article class="rc-entry"><div class="rc-savedline"><span class="rc-status ${s==='expired'?'gray':s==='unlinked'?'warn':''}">${esc(statusLabel(s))}</span>${r.hasPhoto?'<span class="rc-status">📷 Foto</span>':''}<b>${esc(pretty(r.purchaseDate))}</b>${r.purchaseTime?'<span class="rc-muted">ore '+esc(r.purchaseTime)+'</span>':''}</div>
      <h4>${esc(r.store||'Negozio non indicato')}</h4><p><strong>Scontrino:</strong> ${esc(r.number||'da verificare')} &nbsp; <strong>Totale:</strong> ${esc(r.total||'da verificare')} €</p>
      ${r.products?'<p>'+esc(r.products.split('\n').slice(0,4).join(' · '))+'</p>':''}
      ${matches.map(m=>`<div class="rc-associated"><span><strong>${esc(m.name)}</strong><small class="rc-muted"> ${m.played?'✓ Giocato':matchExpired(m)?'Termine indicato superato':'Da giocare'} · scadenza da lista ${esc(pretty(m.playEnd||m.end))}</small></span><button type="button" data-rc-play="${esc(r.id)}" data-rc-con="${esc(m.id)}">${m.played?'↩ Da giocare':'✓ Segna giocato'}</button></div>`).join('')}
      ${!matches.length?'<p class="rc-muted">Nessun concorso associato: puoi aggiungerne più di uno modificando lo scontrino.</p>':''}
      <div class="rc-entries-actions"><button type="button" data-rc-edit="${esc(r.id)}">✏️ Apri / modifica</button><button type="button" data-rc-delete="${esc(r.id)}" class="danger">🗑️ Elimina</button></div></article>`;
    }).join(''):'<div class="rc-placeholder">Nessuno scontrino in questa vista. Per vedere quelli scaduti seleziona «Scaduti / archivio».</div>';
  }
  async function editReceipt(id){const r=receiptList.find(x=>x.id===id);if(!r)return;
    clearForm();editingId=r.id;savedPhotoId=r.hasPhoto?r.id:null;
    $('rcFormTitle').textContent='Modifica scontrino '+pretty(r.purchaseDate);
    const mapping={rcDate:'purchaseDate',rcTime:'purchaseTime',rcStore:'store',rcNumber:'number',rcTotal:'total',rcProducts:'products',rcText:'rawText'};
    Object.entries(mapping).forEach(([el,k])=>{$(el).value=r[k]||'';});
    for(const m of r.matches||[])selected.set(m.id,{...m});
    if(r.hasPhoto){try{preview(await getPhoto(r.id))}catch(e){setOcrStatus('Foto non leggibile: '+e.message);}}
    renderAssociations();$('rcEditor').scrollIntoView({behavior:'smooth',block:'start'});setMessage('Modifica i dati e premi Salva.');
  }
  async function handleEntryClick(e){const b=e.target.closest('[data-rc-edit],[data-rc-delete],[data-rc-play]');if(!b)return;
    const id=b.dataset.rcEdit||b.dataset.rcDelete||b.dataset.rcPlay;const r=receiptList.find(x=>x.id===id);if(!r)return;
    if(b.dataset.rcEdit){await editReceipt(id);return;}
    if(b.dataset.rcDelete){if(!confirm('Eliminare definitivamente questo scontrino e la sua foto da questo dispositivo?'))return;
      try{await dropReceipt(id);if(editingId===id)clearForm();await refresh();renderRegister();setMessage('Scontrino e foto eliminati.');}catch(e){setMessage('Errore cancellazione: '+e.message,'error');}return;
    }
    const item=r.matches?.find(x=>x.id===b.dataset.rcCon);if(!item)return;item.played=!item.played;r.updatedAt=new Date().toISOString();
    try{await putReceipt(r,null);await refresh();renderRegister();}catch(e){setMessage('Errore stato: '+e.message,'error');}
  }
  const fileDataUrl=b=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(b);});
  async function exportBackup(){if(!receiptList.length){setMessage('Nessuno scontrino da esportare.');return;}
    const btn=$('rcExport');btn.disabled=true;setMessage('Preparo il backup locale con foto e dati...');
    try{
      const arr=[];for(const r of receiptList){const photo=r.hasPhoto?await getPhoto(r.id):null;arr.push({...r,imageData:photo?await fileDataUrl(photo):null});}
      const json=JSON.stringify({kind:'caccia-ai-premi-scontrini',schema:1,exportedAt:new Date().toISOString(),records:arr});
      const link=document.createElement('a');const blob=new Blob([json],{type:'application/json'});const url=URL.createObjectURL(blob);
      link.href=url;link.download='Caccia_ai_Premi_Scontrini_Backup_'+todayISO()+'.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
      setMessage('Backup esportato sul tuo dispositivo. Contiene dati personali e foto: conservalo privatamente.');
    }catch(e){setMessage('Errore durante l’esportazione: '+e.message,'error');}finally{btn.disabled=false;}
  }
  async function importBackup(file){if(!file)return; if(file.size>130*1024*1024){setMessage('File troppo grande per l’importazione sul telefono.','error');return;}
    try{const parsed=JSON.parse(await file.text());if(parsed.kind!=='caccia-ai-premi-scontrini'||parsed.schema!==1||!Array.isArray(parsed.records))throw Error('Backup non compatibile.');
      const existing=new Set(receiptList.map(r=>r.id));let count=0,skipped=0;
      for(const x of parsed.records){if(!x||typeof x.id!=='string'||!x.id.startsWith('S')||!/^\d{4}-\d{2}-\d{2}$/.test(x.purchaseDate)){skipped++;continue;}if(existing.has(x.id)){skipped++;continue;}
        let photo=null;if(typeof x.imageData==='string'&&x.imageData.startsWith('data:image/')){const b=await fetch(x.imageData).then(r=>r.blob());if(b.size<=7*1024*1024)photo=b;}
        const m={id:x.id,purchaseDate:x.purchaseDate,purchaseTime:String(x.purchaseTime||'').slice(0,8),store:String(x.store||'').slice(0,150),number:String(x.number||'').slice(0,80),total:String(x.total||'').slice(0,25),products:String(x.products||'').slice(0,15000),rawText:String(x.rawText||'').slice(0,40000),matches:Array.isArray(x.matches)?x.matches.filter(y=>y&&typeof y.id==='string').slice(0,30).map(y=>({id:y.id,name:String(y.name||'').slice(0,220),end:String(y.end||'').slice(0,10),playEnd:String(y.playEnd||'').slice(0,10),played:!!y.played})):[],savedAt:x.savedAt||new Date().toISOString(),updatedAt:new Date().toISOString(),hasPhoto:!!photo};
        await putReceipt(m,photo);existing.add(m.id);count++;
      }
      await refresh();renderRegister();setMessage('Importazione completata: '+count+' scontrini recuperati, '+skipped+' duplicati o non validi saltati.');
    }catch(e){setMessage('Errore importazione: '+e.message,'error');}
  }
  function attachEvents(){
    $('rcImage').addEventListener('change',photoChanged);$('rcOcr').addEventListener('click',runOCR);
    $('rcCropLaunch').addEventListener('click',()=>launchCrop().catch(e=>setOcrStatus('Ritaglio non disponibile: '+(e.message||e))));
    $('rcCropClose').addEventListener('click',closeCrop);$('rcCropRead').addEventListener('click',croppedOCR);
    $('rcCropImage').addEventListener('pointerdown',cropPointerDown);$('rcCropImage').addEventListener('pointermove',cropPointerMove);
    $('rcCropImage').addEventListener('pointerup',cropPointerUp);$('rcCropImage').addEventListener('pointercancel',cropPointerUp);
    $('rcDetailImage').addEventListener('change',detailPhotoChanged);
    $('rcExtract').addEventListener('click',applyExtraction);$('rcForm').addEventListener('submit',saveForm);
    for(const listId of ['rcReview','rcDetailResults'])$(listId).addEventListener('click',event=>{const btn=event.target.closest('button[data-rc-pick]');if(!btn)return;const field=btn.dataset.rcPick==='time'?'rcTime':'rcNumber';$(field).value=btn.dataset.value;$(field).dataset.manualCorrected='yes';$(field).classList.remove('rc-uncertain');btn.parentElement?.querySelectorAll('button[data-rc-pick="'+btn.dataset.rcPick+'"]').forEach(x=>x.disabled=x===btn);setMessage('Valore selezionato: confrontalo con il numero stampato sulla foto.');});
    $('rcNew').addEventListener('click',()=>{clearForm();setMessage('Nuovo scontrino pronto.');});
    $('rcRemovePhoto').addEventListener('click',()=>{closeCrop();releasePhoto();removePhotoRequested=true;savedPhotoId=null;preview(null);setOcrStatus('Foto rimossa dalla modifica: la cancellazione sarà effettiva quando premi Salva.');});
    $('rcSuggestions').addEventListener('change',matchesChanged);$('rcManual').addEventListener('change',matchesChanged);
    $('rcContestSearch').addEventListener('input',renderManual);
    $('rcFilterSearch').addEventListener('input',renderRegister);$('rcStatusFilter').addEventListener('change',renderRegister);
    $('rcList').addEventListener('click',handleEntryClick);
    $('rcExport').addEventListener('click',exportBackup);$('rcImport').addEventListener('change',e=>{importBackup(e.target.files?.[0]);e.target.value='';});
    for(const id of ['rcTime','rcNumber'])$(id).addEventListener('input',()=>{$(id).dataset.manualCorrected='yes';$(id).classList.remove('rc-uncertain');});
    $('rcText').addEventListener('input',()=>{suggestionText='';});$('rcProducts').addEventListener('input',()=>{suggestionText='';});
  }
  async function init(){const panel=$('receiptsPanel');if(!panel)return;css();panel.innerHTML=panelHTML();attachEvents();clearForm();
    try{await refresh();renderRegister();}catch(e){setMessage('Archivio non disponibile: '+(e.message||e)+'. Controlla le impostazioni del browser.','error');$('rcList').innerHTML='<div class="rc-placeholder">Non è possibile leggere o salvare i dati localmente.</div>';}
  }
  function render(){if(!ready){renderRegister();return;}renderRegister();}
  window.ReceiptsApp={init,render,count:()=>receiptList.filter(r=>['pending','unlinked'].includes(statusOf(r))).length,parseText,guessMatches};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();