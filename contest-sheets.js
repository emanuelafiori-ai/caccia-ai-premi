(function(){
'use strict';
var KEY='premi_print_sheets_v1',current=null;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function read(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){return {}}}
function write(x){try{localStorage.setItem(KEY,JSON.stringify(x));return true}catch(e){alert('Impossibile salvare la scheda sul dispositivo.');return false}}
function date(s){return /^\d{4}-\d\d-\d\d$/.test(s||'')?s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4):''}
function identifyPost(c){var s=[c.soldissimi,c.soldissimiUrl,c.source,c.site,c.notes].filter(Boolean).join(' ');var m=s.match(/soldissimi\.it\/forum\/[^\s"'<>]*?\/(\d{6,10})(?:[-/?#\s]|$)/i);return m?m[1]:''}
function getStore(c){var w=String(c.where||'');if(/tutti i|qualsiasi|punti vendita italiani|territorio nazionale|gdo|negozi aderenti|insegne aderenti/i.test(w)&&!/esclusiv|solo presso|soltanto/i.test(w))return '';var list=['Tigotà','Acqua & Sapone','Esselunga','Conad','Coop','Lidl','Carrefour','Eurospin','ALDI','MD','Penny','Pam','Basko','Iperal','Despar','Famila','Bennet','Selex','Crai','Risparmio Casa','Euronics','Arcaplanet','Tigros'];var matches=list.filter(function(n){return w.toLowerCase().indexOf(n.toLowerCase())!==-1});return matches.length===1?matches[0]:''}
function defaults(c,p){var st=getStore(c);return {title:('CONCORSO '+(st?st+' – ':'')+'“'+String(c.name||'').replace(/^concorso\s+/i,'')+'”').toUpperCase(),post:identifyPost(c),start:date(c.start),end:date(c.end),draw:c.draw||'',buy:[c.qty,c.products,p&&p.length?'PRODOTTI E FORMATI:\n'+p.map(function(x){return [x.product,x.format,x.note].filter(Boolean).join(' – ')}).join('\n'):''].filter(Boolean).join('\n\n'),prizes:c.prize||'',how:c.how||'',notes:[c.limits&&'LIMITI: '+c.limits,c.keep&&'DA CONSERVARE: '+c.keep,c.notes,c.source&&'REGOLAMENTO: '+c.source].filter(Boolean).join('\n\n')}}
var fields=[['title','TITOLO IN MAIUSCOLO'],['post','N. POST SOLDISSIMI'],['start','INIZIO'],['end','FINE'],['draw','ESTRAZIONE FINALE'],['buy','ACQUISTO'],['prizes','PREMI'],['how','PARTECIPAZIONE'],['notes','NOTE']];
function values(){var d={};fields.forEach(function(a){var e=document.getElementById('cs-'+a[0]);d[a[0]]=e?e.value.slice(0,15000).trim():''});d.title=d.title.toUpperCase();return d}
function close(){document.getElementById('cs-modal').style.display='none'}
function save(){if(!current)return false;var s=read();s[current]=values();return write(s)}
function open(c,p){if(!c||!c.id)return;current=c.id;var d=Object.assign(defaults(c,p),read()[c.id]||{});if(!d.draw&&c.draw)d.draw=c.draw;var modal=document.getElementById('cs-modal');if(!modal){modal=document.createElement('div');modal.id='cs-modal';document.body.appendChild(modal)}modal.innerHTML='<div class="cs-panel"><div class="cs-top"><b>SCHEDA CONCORSO — MODIFICA E STAMPA</b><button type="button" id="cs-close">✕</button></div><p>I campi sono modificabili. Verifica le informazioni con il regolamento ufficiale. Il numero Soldissimi è l’identificativo del topic nel link, non il totale delle risposte.</p><div class="cs-grid">'+fields.map(function(a){var long=['buy','prizes','how','notes'].includes(a[0]);return '<label class="'+(long?'cs-wide':'')+'"><b>'+a[1]+'</b>'+(long?'<textarea rows="'+(a[0]==='buy'?7:4)+'" id="cs-'+a[0]+'">'+esc(d[a[0]])+'</textarea>':'<input id="cs-'+a[0]+'" value="'+esc(d[a[0]])+'">')+'</label>'}).join('')+'</div><div class="cs-actions"><button type="button" id="cs-save">SALVA</button><button type="button" id="cs-print">STAMPA / PDF</button><button type="button" id="cs-share">📤 CONDIVIDI PDF</button><button type="button" id="cs-dismiss">CHIUDI</button></div></div>';modal.style.display='block';document.getElementById('cs-close').onclick=close;document.getElementById('cs-dismiss').onclick=close;document.getElementById('cs-save').onclick=function(){if(save())alert('Scheda salvata su questo dispositivo.')};document.getElementById('cs-print').onclick=function(){if(save())printSheet()};document.getElementById('cs-share').onclick=shareSheet;document.getElementById('cs-title').addEventListener('input',function(e){e.target.value=e.target.value.toUpperCase()})}
function printSheet(){var d=values(),section=function(t,v){return '<section><h2>'+t+'</h2><p>'+esc(v||'Da completare').replace(/\n/g,'<br>')+'</p></section>'};var html='<!doctype html><html lang="it"><head><meta charset="utf-8"><title>'+esc(d.title)+'</title><style>@page{size:A4;margin:16mm 18mm}body{font:12pt/1.45 Arial,sans-serif;color:black}header{display:flex;justify-content:space-between;gap:12mm;margin-bottom:12mm}h1{font-size:13pt;text-transform:uppercase;max-width:60%;margin:0}.meta{text-align:right;font-size:10pt;white-space:nowrap}h2{font-size:11pt;text-decoration:underline;margin:0 0 5mm}section{break-inside:avoid;margin-bottom:10mm}p{margin:0;overflow-wrap:anywhere}</style></head><body><header><h1>'+esc(d.title)+'</h1><div class="meta">n. post Soldissimi: '+esc(d.post||'da inserire')+'<br>'+esc(d.start)+' ÷ '+esc(d.end)+'<br>E.F.: '+esc(d.draw||'da verificare')+'</div></header>'+section('ACQUISTO',d.buy)+section('PREMI',d.prizes)+section('PARTECIPAZIONE',d.how)+section('NOTE',d.notes)+'</body></html>';var frame=document.createElement('iframe');frame.style.cssText='position:fixed;left:-10000px;top:0;width:800px;height:1100px;border:0';document.body.appendChild(frame);frame.onload=function(){frame.contentWindow.focus();frame.contentWindow.print();setTimeout(function(){frame.remove()},60000)};frame.contentDocument.open();frame.contentDocument.write(html);frame.contentDocument.close()}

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
 line('PERIODO: '+(data.start||'?')+' - '+(data.end||'?'),'F1',10,15);
 pdfLines('ESTRAZIONE FINALE: '+(data.draw||'DA VERIFICARE'),79).forEach(function(t){line(t,'F1',10,15)});
 space(15);
 [['ACQUISTO',data.buy],['PREMI',data.prizes],['PARTECIPAZIONE',data.how],['NOTE',data.notes]].forEach(function(item){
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

window.ContestSheets={open:open,exportData:read,importData:function(d){if(!d||typeof d!=='object'||Array.isArray(d))return;var a=read();Object.keys(d).forEach(function(k){if(/^[A-Z]\d{2,6}$/.test(k)&&d[k]&&typeof d[k]==='object'){a[k]={};fields.forEach(function(f){a[k][f[0]]=String(d[k][f[0]]||'').slice(0,15000)})}});write(a)}};
var css=document.createElement('style');css.textContent='#cs-modal{display:none;position:fixed;inset:0;z-index:9999;background:#071c18aa;overflow:auto;padding:16px}.cs-panel{background:white;color:#19352d;max-width:780px;margin:12px auto;border-radius:16px;padding:20px;box-shadow:0 10px 40px #0005}.cs-top{display:flex;align-items:center;justify-content:space-between}.cs-panel p{font-size:13px;color:#52675b}.cs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.cs-grid label{display:flex;flex-direction:column;gap:4px;font-size:12px}.cs-grid .cs-wide{grid-column:1/-1}.cs-grid input,.cs-grid textarea{border:1px solid #c7d7ce;border-radius:7px;padding:9px;min-width:0;width:100%;font:14px/1.5 Arial,sans-serif}.cs-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:16px}.cs-actions button{background:#175a46;color:white;border:0;padding:11px 15px;border-radius:9px;font-weight:700}.cs-top button{border:0;background:#eee;border-radius:8px;padding:8px}@media(max-width:570px){.cs-grid{grid-template-columns:1fr}.cs-grid label{grid-column:1/-1}}';document.head.appendChild(css);
})();