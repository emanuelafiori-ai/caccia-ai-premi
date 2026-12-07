(function(){
'use strict';
var KEY='premi_print_sheets_v1',current=null,currentContest=null,currentProducts=[],currentState={};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){return {}}}
function write(x){try{localStorage.setItem(KEY,JSON.stringify(x));return true}catch(e){alert('Impossibile salvare la scheda sul dispositivo.');return false}}
function date(s){var v=String(s||'');return /^\d{4}-\d\d-\d\d$/.test(v)?v.slice(8)+'/'+v.slice(5,7)+'/'+v.slice(0,4):v}
function fold(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' e ').replace(/[^a-z0-9]+/g,' ').trim()}
function hasName(text,name){return (' '+fold(text)+' ').indexOf(' '+fold(name)+' ')!==-1}
function postFromUrl(raw){
 try{
  var u=new URL(String(raw).replace(/[),.;\]]+$/,''));if(!/^(?:www\.)?soldissimi\.it$/i.test(u.hostname)||!/^\/forum(?:\/|$)/i.test(u.pathname))return '';
  var topic=u.searchParams.get('t')||u.searchParams.get('threadid');if(/^\d+$/.test(topic||''))return topic;
  var parts=u.pathname.split('/');for(var i=0;i<parts.length;i++){var m=parts[i].match(/^(\d{5,12})(?:-|$)/);if(m)return m[1]}
 }catch(e){}
 return '';
}
// Fonte aggiuntiva già verificata nella Page Master List, 07/12/2026.
var SOLDISSIMI_URLS={C144:'https://www.soldissimi.it/forum/forum/concorsi-a-premi-gioca-e-vinci-con-noi/acquista-e-vinci/20999728-sicilia-poiatti-scade-28-dicembre-2026'};
function soldissimiReference(c,saved){
 c=c||{};saved=saved||{};
 var sources=[c.soldissimi,c.soldissimiUrl,saved.soldissimiUrl,saved.soldissimi,c.source,c.site,c.notes,SOLDISSIMI_URLS[c.id],saved.sources,saved.notes];
 for(var i=0;i<sources.length;i++){
  var urls=String(sources[i]||'').match(/https?:\/\/(?:www\.)?soldissimi\.it\/[^\s"'<>]+/gi)||[];
  for(var j=0;j<urls.length;j++){var n=postFromUrl(urls[j]);if(n)return {number:n,url:urls[j].replace(/[),.;\]]+$/,'')}}
 }
 return null;
}
function identifyPost(c,saved){var ref=soldissimiReference(c,saved);return ref?ref.number:''}
function assignPost(d,topic){
 if(!topic)return d;
 if(d.post&&String(d.post).trim()!==topic){
  var old=String(d.post),note='RIFERIMENTO SOLDISSIMI PRECEDENTE DA CONTROLLARE: '+old;
  if(String(d.notes||'').indexOf(note)===-1)d.notes=(d.notes?d.notes+'\n\n':'')+note;
  var previous=Array.isArray(d.previousSoldissimiReferences)?d.previousSoldissimiReferences.slice():[];
  if(previous.indexOf(old)===-1)previous.push(old);d.previousSoldissimiReferences=previous;
 }
 d.post=topic;return d;
}
var STORE_NAMES=[
 ['Tigotà','Tigota'],['Acqua & Sapone','Acqua e Sapone'],['La Saponeria'],
 ['Esselunga'],['Conad'],['Coop'],['Ipercoop'],['InCoop'],['Lidl'],['Carrefour'],['Eurospin'],
 ['ALDI'],['MD'],['Penny'],['Pam'],['Basko'],['Iperal'],['Despar'],['Famila'],['Bennet'],
 ['Selex'],['Crai'],['Risparmio Casa'],['Euronics'],['Arcaplanet'],['Tigros'],
 ['Finiper'],['Aspiag'],['Seven'],['Poli'],['Orvea'],['Unes'],['il Viaggiator Goloso'],
 ['Autogrill'],['Bricolife'],['Bar Atlantic'],['EKOM'],['Giokids'],['VillaBebè','Villa Bebe'],
 ['Iper La Grande I'],['Bimbo Store','Bimbostore'],['Prénatal','Prenatal'],['Burger King'],
 ['DJI Store','dji-store.it'],['Emisfero'],['Il Gigante'],['Italmark'],
 ['Amazon'],['Blukids'],['Dadi e Mattoncini'],['Excelsa'],['Funside'],['Il Covo del Nerd'],
 ['La Giraffa'],['Mornati Paglia'],['Rocco Giocattoli'],['Star Shop'],['Toys Center'],['Upim']
];
function getStores(c){
 if(!c||(!c.products&&!c.qty))return [];
 var w=String(c.where||'');var explicit=/^\s*(?:solo|soltanto|esclusivamente|esclusiv[ao])\b|\b(?:solo|soltanto|esclusivamente)\s+(?:presso\s+)?(?:i\s+)?(?:negozi|punti vendita|insegne)\b/i.test(w);
 var generic=/tutti i|qualsiasi|territorio nazionale|\bGDO\b|distribuzione moderna|ipermercati|supermercati|drugstore|normali punti vendita|punti vendita\s*(?:\/|fisici,|aderenti fisici)|punti vendita (?:nazionali|italiani|che)|punti vendita fisici (?:e |ed |in |italiani|nazionali)|negozi (?:fisici e|italiani|con )/i.test(w);
 if(generic&&!explicit)return [];
 var allowed=w.replace(/\b(?:esclus[ioae]|eccetto|tranne)\b[\s\S]*$/i,'');
 return STORE_NAMES.filter(function(names){
  var present=names.some(function(n){return hasName(allowed,n)});if(!present)return false;
  if(!explicit&&names.some(function(n){return new RegExp('\\b(?:anche|compreso|compresi|incluso|inclusi|esempio|tra cui|fra cui)\\s+'+fold(n).replace(/[.*+?^$()|[\]\\]/g,'\\$&')+'\\b','i').test(fold(allowed))}))return false;
  return true;
 });
}
function sheetTitle(value,c){
 var label=c&&/premio certo/i.test(c.kind||'')?'PROMOZIONE':'CONCORSO';
 var t=String(value||(label+' “'+String(c&&c.name||'').replace(/^concorso\s+/i,'')+'”')).trim();
 var stores=getStores(c);
 var old=t.match(/^CONCORSO\s+(.+?)\s+[–—-]\s+([“"].*)$/i);
 if(old&&STORE_NAMES.some(function(names){return names.some(function(n){return fold(n)===fold(old[1])&&hasName(old[2],n)})}))t='CONCORSO '+old[2];
 var missing=stores.filter(function(names){return !names.some(function(n){return hasName(t,n)})}).map(function(names){return names[0]});
 if(missing.length)t+=' – '+missing.join(' / ');
 return t.toUpperCase();
}
function sourceText(c){var forum=soldissimiReference(c);return [
 c.source&&'FONTE DEL CONCORSO: '+c.source,
 forum&&forum.url!==c.source&&'SOLDISSIMI: '+forum.url,
 c.verified&&'ULTIMA VERIFICA REGISTRATA: '+date(c.verified),
 c.verification&&'STATO VERIFICA: '+c.verification,
 c.drawSource&&'FONTE ESTRAZIONE: '+c.drawSource,
 c.drawVerified&&'VERIFICA ESTRAZIONE REGISTRATA: '+date(c.drawVerified)
].filter(Boolean).join('\n')}
function defaults(c,p){return {
 title:sheetTitle('',c),post:identifyPost(c),start:date(c.start),end:date(c.end),playEnd:date(c.playEnd),timeLimit:c.timeLimit||'',draw:c.draw||'',
 where:c.where||'',site:c.site||'',
 buy:[c.qty,c.products,p&&p.length?'PRODOTTI E FORMATI:\n'+p.map(function(x){var e=x.ean||x.EAN;return [x.product,x.format,e&&'EAN: '+(Array.isArray(e)?e.join(', '):e),x.note].filter(Boolean).join(' – ')}).join('\n'):''].filter(Boolean).join('\n\n'),
 prizes:c.prize||'',how:c.how||'',
 notes:[c.kind&&'TIPOLOGIA: '+c.kind,c.limits&&'LIMITI: '+c.limits,c.keep&&'DA CONSERVARE: '+c.keep,c.notes,c.playCaveat&&'TERMINE DI GIOCO: '+c.playCaveat].filter(Boolean).join('\n\n'),
 sources:sourceText(c)
}}
var fields=[['title','TITOLO IN MAIUSCOLO'],['post','N. POST SOLDISSIMI'],['start','INIZIO'],['end','FINE ACQUISTI / PERIODO'],['playEnd','ULTIMO GIORNO PER PARTECIPARE'],['timeLimit','ORARI / TERMINE ORARIO'],['draw','ESTRAZIONE FINALE / RECUPERO'],['where','DOVE ACQUISTARE / AMBITO'],['buy','ACQUISTO'],['prizes','PREMI'],['how','PARTECIPAZIONE'],['site','SITO / CANALE DI PARTECIPAZIONE'],['notes','NOTE'],['sources','FONTI E VERIFICHE']];
function normalize(saved,c,p){
 var d=Object.assign({},saved||{}),base=defaults(c||{},p||[]);
 fields.forEach(function(a){var k=a[0];if(d[k]==null||!String(d[k]).trim())d[k]=base[k]||''});
 d.title=sheetTitle(d.title,c);
 assignPost(d,identifyPost(c,d));
 sourceText(c||{}).split('\n').filter(Boolean).forEach(function(line){if(String(d.sources||'').indexOf(line)===-1)d.sources+=(d.sources?'\n':'')+line});
 return d;
}
function values(){
 var d=Object.assign({},currentState);
 fields.forEach(function(a){var e=document.getElementById('cs-'+a[0]);if(e)d[a[0]]=e.value});
 return normalize(d,currentContest,currentProducts);
}
function fill(d){fields.forEach(function(a){var e=document.getElementById('cs-'+a[0]);if(e)e.value=d[a[0]]||''})}
function close(){document.getElementById('cs-modal').style.display='none'}
function save(){if(!current)return false;var s=read();currentState=Object.assign({},s[current]||{},values());s[current]=currentState;fill(currentState);return write(s)}
function open(c,p){if(!c||!c.id)return;current=c.id;currentContest=c;currentProducts=p||[];var saved=read(),d=normalize(saved[c.id],c,p);currentState=d;if(saved[c.id]&&JSON.stringify(saved[c.id])!==JSON.stringify(d)){saved[c.id]=d;write(saved)}var modal=document.getElementById('cs-modal');if(!modal){modal=document.createElement('div');modal.id='cs-modal';document.body.appendChild(modal)}modal.innerHTML='<div class="cs-panel"><div class="cs-top"><b>SCHEDA CONCORSO — MODIFICA E STAMPA</b><button type="button" id="cs-close">✕</button></div><p>I campi sono modificabili. Verifica le informazioni con il regolamento ufficiale. Il numero Soldissimi è l’identificativo della discussione nel link. Titolo e insegne obbligatorie vengono aggiornati anche nelle schede già salvate; le tue annotazioni restano conservate.</p><div class="cs-grid">'+fields.map(function(a){var long=['where','buy','prizes','how','site','notes','sources'].includes(a[0]);return '<label class="'+(long?'cs-wide':'')+'"><b>'+a[1]+'</b>'+(long?'<textarea rows="'+(a[0]==='buy'?7:4)+'" id="cs-'+a[0]+'">'+esc(d[a[0]])+'</textarea>':'<input id="cs-'+a[0]+'" value="'+esc(d[a[0]])+'">')+'</label>'}).join('')+'</div><div class="cs-actions"><button type="button" id="cs-save">SALVA</button><button type="button" id="cs-print">STAMPA / PDF</button><button type="button" id="cs-share">📤 CONDIVIDI PDF</button><button type="button" id="cs-dismiss">CHIUDI</button></div></div>';modal.style.display='block';document.getElementById('cs-close').onclick=close;document.getElementById('cs-dismiss').onclick=close;document.getElementById('cs-save').onclick=function(){if(save())alert('Scheda salvata su questo dispositivo.')};document.getElementById('cs-print').onclick=function(){if(save())printSheet()};document.getElementById('cs-share').onclick=shareSheet;document.getElementById('cs-title').addEventListener('input',function(e){e.target.value=e.target.value.toUpperCase()})}
function printSheet(){
 var d=values(),section=function(t,v){return '<section><h2>'+t+'</h2><p>'+esc(v||'Da completare').replace(/\n/g,'<br>')+'</p></section>'};
 var how=[d.how,d.site&&'SITO / CANALE: '+d.site].filter(Boolean).join('\n\n');
 var html='<!doctype html><html lang="it"><head><meta charset="utf-8"><title>'+esc(d.title)+'</title><style>@page{size:A4;margin:16mm 18mm}body{font:11pt/1.4 Arial,sans-serif;color:black}header{margin-bottom:8mm}h1{font-size:14pt;text-transform:uppercase;margin:0 0 5mm}.meta{font-size:10pt;overflow-wrap:anywhere}h2{font-size:11pt;text-decoration:underline;margin:0 0 3mm}section{margin-bottom:6mm}h2{break-after:avoid}p{margin:0;overflow-wrap:anywhere;orphans:3;widows:3}</style></head><body><header><h1>'+esc(d.title)+'</h1><div class="meta">N. POST SOLDISSIMI: '+esc(d.post||'da verificare')+'<br>INIZIO: '+esc(d.start||'da verificare')+' — FINE ACQUISTI / PERIODO: '+esc(d.end||'da verificare')+'<br>ULTIMO GIORNO PER PARTECIPARE: '+esc(d.playEnd||'da verificare nel regolamento')+(d.timeLimit?'<br>ORARI / TERMINE ORARIO: '+esc(d.timeLimit):'')+'<br>ESTRAZIONE FINALE / RECUPERO: '+esc(d.draw||'da verificare nel regolamento')+'</div></header>'+section('DOVE ACQUISTARE / AMBITO',d.where)+section('ACQUISTO',d.buy)+section('PREMI',d.prizes)+section('PARTECIPAZIONE',how)+section('NOTE',d.notes)+section('FONTI E VERIFICHE',d.sources)+'</body></html>';
 var frame=document.createElement('iframe');frame.style.cssText='position:fixed;left:-10000px;top:0;width:800px;height:1100px;border:0';document.body.appendChild(frame);frame.onload=function(){frame.contentWindow.focus();frame.contentWindow.print();setTimeout(function(){frame.remove()},60000)};frame.contentDocument.open();frame.contentDocument.write(html);frame.contentDocument.close()
}

function pdfLatin(v){
 var map={'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
 return Array.from(String(v||'').normalize('NFC')).map(function(ch){var n=ch.charCodeAt(0);return n<256?String.fromCharCode(n):map[ch]!=null?String.fromCharCode(map[ch]):'?'}).join('');
}
function pdfQuote(v){return pdfLatin(v).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)').replace(/[\r\n]/g,' ')}
function pdfLines(v,limit){
 var out=[];String(v||'Da completare').split(/\r?\n/).forEach(function(para){
  if(!para.trim()){out.push('');return}
  var words=para.trim().split(/\s+/),line='';
  words.forEach(function(word){while(word.length>limit){if(line){out.push(line);line=''}out.push(word.slice(0,limit));word=word.slice(limit)}
   if(!word)return;if(!line)line=word;else if(line.length+1+word.length<=limit)line+=' '+word;else{out.push(line);line=word}
  });if(line)out.push(line);
 });return out
}
function makePdf(data){
 var pages=[[]],y=794;
 function next(){pages.push([]);y=794}
 function line(text,font,size,leading){if(y<52)next();pages[pages.length-1].push('BT /'+font+' '+size+' Tf 44 '+y+' Td ('+pdfQuote(text)+') Tj ET');y-=leading}
 function space(n){if(y-n<52)next();else y-=n}
 pdfLines(data.title.toUpperCase(),60).forEach(function(t){line(t,'F2',12,17)});
 space(6);
 line('N. POST SOLDISSIMI: '+(data.post||'DA INSERIRE'),'F1',10,15);
 pdfLines('INIZIO: '+(data.start||'DA VERIFICARE')+' - FINE ACQUISTI / PERIODO: '+(data.end||'DA VERIFICARE'),79).forEach(function(t){line(t,'F1',10,15)});
 pdfLines('ULTIMO GIORNO PER PARTECIPARE: '+(data.playEnd||'DA VERIFICARE NEL REGOLAMENTO'),79).forEach(function(t){line(t,'F1',10,15)});
 if(data.timeLimit)pdfLines('ORARI / TERMINE ORARIO: '+data.timeLimit,79).forEach(function(t){line(t,'F1',10,15)});
 pdfLines('ESTRAZIONE FINALE / RECUPERO: '+(data.draw||'DA VERIFICARE NEL REGOLAMENTO'),79).forEach(function(t){line(t,'F1',10,15)});
 space(15);
 [['DOVE ACQUISTARE / AMBITO',data.where],['ACQUISTO',data.buy],['PREMI',data.prizes],['PARTECIPAZIONE',[data.how,data.site&&'SITO / CANALE: '+data.site].filter(Boolean).join('\n\n')],['NOTE',data.notes],['FONTI E VERIFICHE',data.sources]].forEach(function(item){
  if(y<90)next();line(item[0],'F2',11,17);space(3);
  pdfLines(item[1],78).forEach(function(t){line(t,'F1',10.5,14)});
  space(16);
 });
 var objects=[null,'<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>'];
 var kids=[];
 pages.forEach(function(commands,i){var pageId=5+i*2,contentId=pageId+1;kids.push(pageId+' 0 R');
 objects[pageId]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+contentId+' 0 R >>';
 var stream=commands.join('\n')+'\n';objects[contentId]='<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream';
 });
 objects[2]='<< /Type /Pages /Count '+pages.length+' /Kids [ '+kids.join(' ')+' ] >>';
 var pdf='%PDF-1.4\n%'+String.fromCharCode(226,227,207,211)+'\n',offsets=[0];
 for(var i=1;i<objects.length;i++){offsets[i]=pdf.length;pdf+=i+' 0 obj\n'+objects[i]+'\nendobj\n'}
 var start=pdf.length;pdf+='xref\n0 '+objects.length+'\n0000000000 65535 f \n';
 for(var j=1;j<objects.length;j++)pdf+=String(offsets[j]).padStart(10,'0')+' 00000 n \n';
 pdf+='trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF';
 var bytes=new Uint8Array(pdf.length);for(var k=0;k<pdf.length;k++)bytes[k]=pdf.charCodeAt(k)&255;
 return new Blob([bytes],{type:'application/pdf'});
}
function downloadPdf(file){var u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download=file.name;a.click();setTimeout(function(){URL.revokeObjectURL(u)},60000)}
async function shareSheet(){
 if(!save())return;
 var d=values(),name='SCHEDA_CONCORSO_'+String(current||'').replace(/[^A-Z0-9_-]/gi,'')+'.pdf';
 var blob=makePdf(d),file=new File([blob],name,{type:'application/pdf'});
 if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){
  try{await navigator.share({files:[file],title:d.title});return}
  catch(e){if(e.name==='AbortError')return;if(e.name!=='TypeError'&&e.name!=='NotAllowedError'){alert('Condivisione non riuscita: '+e.message);return}}
 }
 downloadPdf(file);
 alert('Questo browser non permette di allegare direttamente il PDF. Ho preparato il file: aprilo dalla cartella Download e scegli Condividi per inviarlo su WhatsApp o email.');
}

window.ContestSheets={open:open,exportData:read,importData:function(d){
 if(!d||typeof d!=='object'||Array.isArray(d))return;
 var a=read();Object.keys(d).forEach(function(k){
  if(/^[A-Z]{1,3}\d{1,6}$/.test(k)&&d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k])){
   var merged=Object.assign({},a[k]||{},d[k]);
   fields.forEach(function(f){if(merged[f[0]]!=null)merged[f[0]]=String(merged[f[0]])});
   if(merged.title)merged.title=String(merged.title).toUpperCase();
   assignPost(merged,identifyPost({},merged));
   a[k]=merged;
  }
 });write(a)
}};
var css=document.createElement('style');css.textContent='#cs-modal{display:none;position:fixed;inset:0;z-index:9999;background:#071c18aa;overflow:auto;padding:16px}.cs-panel{background:white;color:#19352d;max-width:780px;margin:12px auto;border-radius:16px;padding:20px;box-shadow:0 10px 40px #0005}.cs-top{display:flex;align-items:center;justify-content:space-between}.cs-panel p{font-size:13px;color:#52675b}.cs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.cs-grid label{display:flex;flex-direction:column;gap:4px;font-size:12px}.cs-grid .cs-wide{grid-column:1/-1}.cs-grid input,.cs-grid textarea{border:1px solid #c7d7ce;border-radius:7px;padding:9px;min-width:0;width:100%;font:14px/1.5 Arial,sans-serif}.cs-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:16px}.cs-actions button{background:#175a46;color:white;border:0;padding:11px 15px;border-radius:9px;font-weight:700}.cs-top button{border:0;background:#eee;border-radius:8px;padding:8px}@media(max-width:570px){.cs-grid{grid-template-columns:1fr}.cs-grid label{grid-column:1/-1}}';document.head.appendChild(css);
})();
