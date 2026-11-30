{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY = 'zakat/state';
const CATS = [
  {k:'cash', t:'Cash & bank balances', hint:'Savings, current, FDs, cash at home, wallets', kind:'amt'},
  {k:'gold', t:'Gold', hint:'Jewellery and coins – by weight', kind:'metal'},
  {k:'silver', t:'Silver', hint:'Jewellery, coins, utensils – by weight', kind:'metal'},
  {k:'lent', t:'Money lent to others', hint:'Loans you expect to get back', kind:'amt'},
  {k:'inv', t:'Mutual funds & shares', hint:'Current value', kind:'amt', opt:'inv'},
  {k:'nps', t:'NPS / pension', hint:'Current value', kind:'amt', opt:'nps'},
  {k:'resale', t:'Property bought for resale', hint:'Market value (not your home)', kind:'amt'},
  {k:'stock', t:'Business stock / goods for sale', hint:'At selling value', kind:'amt'},
  {k:'debts', t:'Debts you owe now', hint:'Deducted – loans, dues, unpaid bills', kind:'amt', neg:true},
];
const PURITY = {gold:[['24K', 1], ['22K', 0.916], ['21K', 0.875], ['18K', 0.75], ['14K', 0.585]], silver:[['999 (pure)', 1], ['925 (sterling)', 0.925], ['800', 0.8]]};
const blankPerson = n => ({name:n, items:Object.fromEntries(CATS.map(c => [c.k, []]))});
let S = {cur:'$', gold:'', silver:'', basis:'', inv:'Yes', nps:'No', zdate:'', people:[blankPerson('Me')]};
let HISTORY = [];
let IMPORT_PREVIEW = null;

/* ---------- storage: phone (Android) or this browser ---------- */
function load() {
  try {
    const t = window.AndroidStore ? window.AndroidStore.get(KEY) : localStorage.getItem(KEY);
    if (t) { const o = JSON.parse(t); if (o && o.people) S = Object.assign(S, o); }
  } catch (e) {}
  try { HISTORY = JSON.parse(localStorage.getItem('zakat/history') || '[]'); } catch(e) { HISTORY = []; }
  S.people.forEach(p => CATS.forEach(c => { p.items[c.k] = p.items[c.k] || []; }));
}
let saveT = null;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { const t = JSON.stringify(S); try { localStorage.setItem(KEY, t); } catch (e) {} }, 250);
}

/* ---------- maths ---------- */
const num = v => { const n = parseFloat(String(v ?? '').replace(/[,\s₹$]/g, '')); return isNaN(n) ? 0 : n; };
const rate = k => num(S[k]);
function catValue(p, c) {
  const list = p.items[c.k] || [];
  if (c.kind === 'metal') return list.reduce((a, it) => a + num(it.g) * (it.p === undefined || it.p === '' ? 1 : num(it.p)) * rate(c.k), 0);
  return list.reduce((a, it) => a + num(it.a), 0);
}
function counted(c) { return !c.opt || S[c.opt] === 'Yes'; }
function nisab() {
  if (S.basis === 'Gold') return rate('gold') ? 85 * rate('gold') : null;
  if (S.basis === 'Silver') return rate('silver') ? 595 * rate('silver') : null;
  return null;
}
function personCalc(p) {
  const parts = CATS.map(c => ({c, v:catValue(p, c), on:counted(c)}));
  const wealth = parts.reduce((a, x) => a + (x.on ? (x.c.neg ? -x.v : x.v) : 0), 0);
  const n = nisab();
  const due = n === null ? null : (wealth >= n ? wealth * 0.025 : 0);
  return {parts, wealth, nisab:n, due};
}
const money = v => S.cur + ' ' + Math.round(v).toLocaleString('en-IN');
const money2 = v => S.cur + ' ' + v.toLocaleString('en-IN', {minimumFractionDigits:0, maximumFractionDigits:2});

/* ---------- step 1: rates & choices ---------- */
function ratesView() {
  const seg = (k, opts) => `<div class="seg">${opts.map(o => `<button data-seg="${k}" data-v="${o}" class="${S[k] === o ? 'on' : ''}">${esc(o)}</button>`).join('')}</div>`;
  return `<h1>Rates & choices</h1><p class="note">Type today's rates in your currency. Everything stays on this phone.</p>
  <div class="card">
   <label class="f"><span>Currency symbol</span><input data-k="cur" value="${esc(S.cur)}" maxlength="4"></label>
   <label class="f"><span>Gold rate – 24K, per gram</span><input data-k="gold" inputmode="decimal" value="${esc(S.gold)}" placeholder="e.g. 13000"></label>
   <label class="f"><span>Silver rate – 999, per gram</span><input data-k="silver" inputmode="decimal" value="${esc(S.silver)}" placeholder="e.g. 165"></label>
  </div>
  <h2>Nisab basis</h2><p class="note">The minimum wealth before Zakat is due. Gold = 85 g of gold; Silver = 595 g of silver. Many Hanafi scholars advise silver as it benefits the poor – ask your scholar.</p>
  ${seg('basis', ['Gold', 'Silver'])}
  <div class="note" id="nisabNote" style="margin-top:8px"></div>
  <h2>What to count</h2>
  <div class="card"><div class="note">Mutual funds & shares</div>${seg('inv', ['Yes', 'No'])}
   <div class="note" style="margin-top:12px">NPS / pension you can't withdraw yet</div>${seg('nps', ['Yes', 'No'])}</div>
  <label class="f"><span>Your Zakat date (optional, e.g. 1st Ramadan)</span><input data-k="zdate" value="${esc(S.zdate)}" placeholder="e.g. 1 Ramadan 1448"></label>
  <h2>Data & privacy</h2><div class="card"><p class="note">Your entries are saved on this iPhone/browser. Export a backup before changing devices or clearing browser data.</p><div class="toolrow"><button id="backup">Download backup</button><button id="restore">Restore backup</button><input id="restoreFile" type="file" accept="application/json" hidden></div></div>
  <div style="margin:16px 0"><a href="#wealth"><button class="pri" style="width:100%">Next: enter wealth</button></a></div>`;
}
function nisabNote() { const el = $('#nisabNote'); if (!el) return; const n = nisab(); el.textContent = !S.basis ? 'Choose Gold or Silver.' : n === null ? `Type the ${S.basis.toLowerCase()} rate above.` : `Nisab today: ${money(n)}`; }

/* ---------- step 2: wealth per person ---------- */
function itemRow(pi, c, it, ii) {
  const del = `<button class="x" data-del="${pi}|${c.k}|${ii}" aria-label="Remove">×</button>`;
  if (c.kind === 'metal') {
    const opts = PURITY[c.k].map(([l, v]) => `<option value="${v}"${num(it.p ?? 1) === v ? ' selected' : ''}>${l}</option>`).join('');
    return `<div class="row3"><input data-it="${pi}|${c.k}|${ii}|l" value="${esc(it.l)}" placeholder="Item"><input data-it="${pi}|${c.k}|${ii}|g" inputmode="decimal" value="${esc(it.g)}" placeholder="grams"><select data-it="${pi}|${c.k}|${ii}|p">${opts}</select>${del}</div>`;
  }
  return `<div class="item"><input data-it="${pi}|${c.k}|${ii}|l" value="${esc(it.l)}" placeholder="Label"><input data-it="${pi}|${c.k}|${ii}|a" inputmode="decimal" value="${esc(it.a)}" placeholder="Amount">${del}</div>`;
}
function wealthView() {
  return `<h1>Wealth</h1><p class="note">Add each family member and what they own on the Zakat date. Each person's Zakat is worked out separately.</p>` +
  S.people.map((p, pi) => `<div class="person">
    <div class="phead"><input data-name="${pi}" value="${esc(p.name)}" placeholder="Name">${S.people.length > 1 ? `<button class="x" data-delp="${pi}" aria-label="Remove person">×</button>` : ''}</div>
    ${CATS.map(c => `<div class="cat"${counted(c) ? '' : ' style="opacity:.55"'}><h3>${esc(c.t)}${c.neg ? ' (−)' : ''}<span id="sub-${pi}-${c.k}"></span></h3><div class="note">${esc(c.hint)}${counted(c) ? '' : ' · not counted (see Rates)'}${c.kind === 'metal' && !rate(c.k) ? ' · type the rate in step 1' : ''}</div>
      ${(p.items[c.k] || []).map((it, ii) => itemRow(pi, c, it, ii)).join('')}
      <button class="add" data-add="${pi}|${c.k}">+ Add</button></div>`).join('')}
    <div class="kv tot" style="margin-top:10px"><span>Zakatable wealth</span><span class="v" id="tot-${pi}"></span></div>
  </div>`).join('') +
  `<button class="add" id="addp">+ Add family member</button>
  <div style="margin:16px 0"><a href="#result"><button class="pri" style="width:100%">See Zakat</button></a></div>`;
}
function refreshTotals() {
  S.people.forEach((p, pi) => {
    CATS.forEach(c => { const el = $(`#sub-${pi}-${c.k}`); if (el) { const v = catValue(p, c); el.textContent = v ? money(v) : ''; } });
    const t = $(`#tot-${pi}`); if (t) t.textContent = money(personCalc(p).wealth);
  });
}

/* ---------- Excel / CSV import: all parsing happens in this browser ---------- */
function importView() {
 return `<h1>Import your portfolio</h1><p class="note">Choose an Excel (.xlsx/.xls) or CSV file from your device. The file is read in this browser; its contents are not sent to our server.</p>
 <div class="card"><label class="f"><span>Select portfolio file</span><input id="portfolioFile" type="file" accept=".xlsx,.xls,.csv"></label>
 <p class="note">We look for familiar headings such as Holder, Person, Balance, Current Value, Amount, Weight and Metal. Unrecognised or absent categories remain zero.</p>
 <button class="pri" id="template">Download simple Excel template</button></div>
 <div id="importPreview">${IMPORT_PREVIEW ? previewHTML() : '<p class="note">No file selected yet.</p>'}</div>
 <div class="warn">Please review every detected amount before importing. A net-worth value is not automatically zakatable: personal-use property, pension, investments and debts may need a separate scholarly decision.</div>`;
}
function previewHTML(){
 if(!IMPORT_PREVIEW) return '';
 const rows=IMPORT_PREVIEW.rows;
 return `<div class="card"><h2>Import preview</h2><p class="note">${rows.length} item(s) detected. Missing categories will remain zero.</p>${rows.map((r,i)=>`<div class="kv"><span>${esc(r.person)} · ${esc(CATS.find(c=>c.k===r.cat)?.t||r.cat)}${r.label?' · '+esc(r.label):''}</span><span class="v">${r.cat==='gold'||r.cat==='silver'?esc(r.grams)+' g':money(r.amount)}</span></div>`).join('')}<div class="acts"><button class="pri" id="applyImport">Import these values</button><button id="cancelImport">Cancel</button></div></div>`;
}
const norm = x => String(x??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function classify(sheet, headers){
 const z=norm(sheet+' '+headers.join(' '));
 if(/gold|silver|jewellery|jewelry|metal/.test(z)) return /silver/.test(z) && !/gold/.test(z) ? 'silver' : (/gold/.test(z) && !/silver/.test(z) ? 'gold' : 'metal');
 if(/cash|bank|saving|current account|fixed deposit|wallet/.test(z)) return 'cash';
 if(/money lent|lent|receivable|loan given/.test(z)) return 'lent';
 if(/mutual fund|mf fund|equity|share|stock portfolio|investment/.test(z)) return 'inv';
 if(/nps|pension|retirement/.test(z)) return 'nps';
 if(/property|real estate|plot|flat|commercial unit/.test(z)) return 'resale';
 if(/business stock|inventory|goods for sale|trading stock/.test(z)) return 'stock';
 if(/debt|loan|liabilit|payable|credit card|outstanding/.test(z)) return 'debts';
 return null;
}
function findCol(headers, patterns){ return headers.findIndex(h=>patterns.some(p=>p.test(norm(h)))); }
function parseWorkbook(wb){
 const out=[]; const people=new Set();
 for(const sn of wb.SheetNames){
  const ws=wb.Sheets[sn], matrix=XLSX.utils.sheet_to_json(ws,{header:1,defval:null,raw:true});
  for(let ri=0;ri<Math.min(matrix.length,80);ri++){
   const hdr=(matrix[ri]||[]).map(v=>String(v??''));
   const personCol=findCol(hdr,[/^holder$/, /^person$/, /^owner$/, /^member$/, /family member/, /name of owner/]);
   const amountCol=findCol(hdr,[/current value/, /market value/, /expected balance now/, /^inr value/, /^balance$/, /outstanding/, /^amount$/, /value now/, /latest value/, /present value/, /net value/]);
   const weightCol=findCol(hdr,[/weight.*g/, /grams?/, /weight/]);
   const metalCol=findCol(hdr,[/^metal$/, /gold.*silver/]);
   const purityCol=findCol(hdr,[/purity/]);
   let cat=classify(sn,hdr);
   if(cat==='metal' && metalCol>=0) cat=null;
   if(!cat && metalCol>=0) cat='metal';
   if(!cat) continue;
   if(cat==='gold'||cat==='silver') cat='metal';
   const labelCol=findCol(hdr,[/^item$/, /^scheme$/, /bank.*account/, /^account$/, /location/, /^asset$/, /description/]);
   const dataRows=matrix.slice(ri+1);
   for(const row of dataRows){
    if(!row || !row.some(v=>v!==null && v!=='')) continue;
    let metal=metalCol>=0?norm(row[metalCol]):'';
    let actualCat=cat;
    if(cat==='metal'){ if(/silver/.test(metal)) actualCat='silver'; else if(/gold/.test(metal)) actualCat='gold'; else if(/gold/.test(norm(sn))) actualCat='gold'; else if(/silver/.test(norm(sn))) actualCat='silver'; else continue; }
    let amount=amountCol>=0?Number(String(row[amountCol]??'').replace(/[,₹$\s]/g,'')):NaN;
    let grams=weightCol>=0?Number(String(row[weightCol]??'').replace(/[,\s]/g,'')):NaN;
    if(actualCat==='gold'||actualCat==='silver') { if(!(grams>0)) continue; }
    else if(!(amount>0)) continue;
    let person=personCol>=0?String(row[personCol]??'').trim():'Me';
    if(!person || /^total|family total$/i.test(person)) continue;
    people.add(person);
    const purity=purityCol>=0?row[purityCol]:'';
    out.push({person,cat:actualCat,amount:Number.isFinite(amount)?amount:0,grams:Number.isFinite(grams)?grams:0,purity:purity,label:labelCol>=0?String(row[labelCol]??''):sn});
   }
  }
 }
 // De-duplicate identical row detections from overlapping header matches
 const seen=new Set(); return out.filter(r=>{const k=[r.person,r.cat,r.amount,r.grams,r.label].join('|');if(seen.has(k))return false;seen.add(k);return true;});
}
function importFile(file){
 const reader=new FileReader(); reader.onload=ev=>{try{
  let wb;if(file.name.toLowerCase().endsWith('.csv')) wb=XLSX.read(ev.target.result,{type:'string'}); else wb=XLSX.read(ev.target.result,{type:'array',cellDates:true});
  const rows=parseWorkbook(wb); IMPORT_PREVIEW={rows}; const box=$('#importPreview'); if(box) box.innerHTML=previewHTML();
  if(!rows.length) { IMPORT_PREVIEW=null; if(box) box.innerHTML='<div class="warn">No rows could be recognised. Try a sheet with clear column headings such as Person, Category and Amount, or use the template.</div>'; }
 }catch(err){alert('Could not read this workbook. Please check that it is a valid Excel or CSV file.');}};
 if(file.name.toLowerCase().endsWith('.csv')) reader.readAsText(file); else reader.readAsArrayBuffer(file);
}
function applyImport(){
 if(!IMPORT_PREVIEW?.rows?.length) return;
 const byName=new Map(S.people.map((p,i)=>[norm(p.name),i]));
 for(const r of IMPORT_PREVIEW.rows){
  let pi=byName.get(norm(r.person));
  if(pi===undefined){pi=S.people.length;S.people.push(blankPerson(r.person));byName.set(norm(r.person),pi);}
  const arr=S.people[pi].items[r.cat];
  if(r.cat==='gold'||r.cat==='silver'){
   const purity=Number(r.purity); arr.push({l:r.label,g:String(r.grams),p:Number.isFinite(purity)&&purity>0&&purity<=1?purity:1});
  } else arr.push({l:r.label,a:String(r.amount)});
 }
 IMPORT_PREVIEW=null; save(); location.hash='#wealth'; render(); alert('Imported. Please review the values and your Zakat inclusion choices.');
}
function downloadTemplate(){
 const data=[['Person','Category','Description','Amount','Weight (g)','Purity (decimal)','Currency'],['Me','Cash & bank','Bank balance',1000,'','','USD'],['Me','Gold','22K jewellery','',25,0.916,'USD'],['Me','Silver','Silver coins','',100,1,'USD'],['Me','Money lent','Loan receivable',200,'','','USD'],['Me','Mutual funds & shares','Fund value',500,'','','USD'],['Me','NPS / pension','Pension value',0,'','','USD'],['Me','Property for resale','Plot held for resale',0,'','','USD'],['Me','Business stock','Goods for sale',0,'','','USD'],['Me','Debts owed','Current debts',100,'','','USD']];
 const ws=XLSX.utils.aoa_to_sheet(data); const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Portfolio'); XLSX.writeFile(wb,'zakat-portfolio-template.xlsx');
}

/* ---------- step 3: result ---------- */
function historyView() {
  if (!HISTORY.length) return `<h1>Previous years</h1><p class="note">Saved annual summaries will appear here. Open Zakat results and choose “Save this year” to keep a record before starting a new year.</p>`;
  return `<h1>Previous years</h1><p class="note">Stored on this device. Keep a separate backup for safekeeping.</p>` + HISTORY.slice().reverse().map((h, i) => `<div class="card"><div class="kv tot"><span>${esc(h.date || 'Undated record')}</span><span class="v">${esc(h.total || '')}</span></div><div class="note">${esc(h.savedAt || '')} · ${esc(h.people || '')} family member(s)</div><button data-history="${HISTORY.length-1-i}">View summary</button></div>`).join('');
}
function resultView() {
  const calcs = S.people.map(p => ({p, r:personCalc(p)}));
  const n = nisab();
  const total = calcs.reduce((a, x) => a + (x.r.due || 0), 0);
  let warn = '';
  if (!S.basis) warn = 'Choose the nisab basis (Gold or Silver) in step 1.';
  else if (n === null) warn = `Type the ${S.basis.toLowerCase()} rate in step 1.`;
  const goldUsed = S.people.some(p => (p.items.gold || []).length) && !rate('gold');
  const silverUsed = S.people.some(p => (p.items.silver || []).length) && !rate('silver');
  if (goldUsed) warn += (warn ? ' ' : '') + 'Gold is listed but the gold rate is missing.';
  if (silverUsed) warn += (warn ? ' ' : '') + 'Silver is listed but the silver rate is missing.';
  const lines = calcs.map(({p, r}) => `<div class="card"><div class="kv tot"><span>${esc(p.name || 'Unnamed')}</span><span class="v">${r.due === null ? '—' : money2(r.due)}</span></div>
    ${r.parts.filter(x => x.v && x.on).map(x => `<div class="kv${x.c.neg ? ' neg' : ''}"><span>${esc(x.c.t)}</span><span class="v">${x.c.neg ? '− ' : ''}${money(x.v)}</span></div>`).join('')}
    <div class="kv tot"><span>Zakatable wealth</span><span class="v">${money(r.wealth)}</span></div>
    <div class="kv"><span>Above nisab?</span><span class="v">${r.nisab === null ? '—' : r.wealth >= r.nisab ? '<span class="pill">Yes – 2.5% due</span>' : '<span class="pill no">No Zakat due</span>'}</span></div></div>`).join('');
  return `<h1>Zakat due</h1>${warn ? `<div class="warn">${esc(warn)}</div>` : ''}
  <div class="res"><div class="lab">Family total${S.zdate ? ' · ' + esc(S.zdate) : ''}</div><div class="big">${n === null ? '—' : money2(total)}</div>
   <div class="lab">${n === null ? 'Nisab not set' : 'Nisab: ' + esc(money(n)) + ' (' + esc(S.basis) + ')'}</div></div>
  ${lines}
  <div class="acts" style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0"><button id="copy">Copy summary</button><button id="pdf">Export PDF</button><button id="archive">Save this year</button><button id="reset">Start a new year…</button></div><div id="msg" class="note"></div>
  <p class="note">Hanafi method: on your Zakat date, add up everything zakatable you own that day – money received during the year included – minus debts due now. Your home, car, furniture and personal-use items are not counted. Gold, silver and cash are combined to reach nisab. This is a calculator, not a fatwa – confirm your own case with a scholar.</p>`;
}
function summaryText() {
  const n = nisab(); const out = ['Zakat summary' + (S.zdate ? ' – ' + S.zdate : ''), 'Nisab: ' + (n === null ? 'not set' : money(n) + ' (' + S.basis + ')')];
  let tot = 0;
  S.people.forEach(p => { const r = personCalc(p); tot += r.due || 0; out.push(`${p.name || 'Unnamed'}: wealth ${money(r.wealth)} → Zakat ${r.due === null ? '—' : money2(r.due)}`); });
  out.push('Family total: ' + (n === null ? '—' : money2(tot)));
  return out.join('\n');
}

/* ---------- render & events ---------- */
function render() {
  const h = (location.hash || '#rates').slice(1);
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.k === h));
  const app = $('#app');
  if (h === 'import') app.innerHTML = importView();
  else if (h === 'wealth') { app.innerHTML = wealthView(); refreshTotals(); }
  else if (h === 'result') app.innerHTML = resultView();
  else if (h === 'history') app.innerHTML = historyView();
  else { app.innerHTML = ratesView(); nisabNote(); }
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.k) { S[t.dataset.k] = t.value; nisabNote(); save(); return; }
  if (t.dataset.name !== undefined) { S.people[+t.dataset.name].name = t.value; save(); return; }
  if (t.dataset.it) { const [pi, k, ii, f] = t.dataset.it.split('|'); S.people[+pi].items[k][+ii][f] = t.value; refreshTotals(); save(); }
});
document.addEventListener('change', e => { const t = e.target; if (t.tagName === 'SELECT' && t.dataset.it) { const [pi, k, ii, f] = t.dataset.it.split('|'); S.people[+pi].items[k][+ii][f] = t.value; refreshTotals(); save(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.seg) { S[b.dataset.seg] = b.dataset.v; save(); render(); return; }
  if (b.id === 'applyImport') { applyImport(); return; }
  if (b.id === 'cancelImport') { IMPORT_PREVIEW=null; render(); return; }
  if (b.id === 'template') { downloadTemplate(); return; }
  if (b.dataset.add) { const [pi, k] = b.dataset.add.split('|'); const c = CATS.find(x => x.k === k); S.people[+pi].items[k].push(c.kind === 'metal' ? {l:'', g:'', p:1} : {l:'', a:''}); save(); render(); const ins = document.querySelectorAll(`[data-it^="${pi}|${k}|"]`); if (ins.length) ins[ins.length - (c.kind === 'metal' ? 3 : 2)].focus(); return; }
  if (b.dataset.del) { const [pi, k, ii] = b.dataset.del.split('|'); S.people[+pi].items[k].splice(+ii, 1); save(); render(); return; }
  if (b.dataset.delp) { const pi = +b.dataset.delp; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Remove?'; b.style.width = 'auto'; b.style.padding = '0 10px'; return; } S.people.splice(pi, 1); save(); render(); return; }
  if (b.id === 'addp') { S.people.push(blankPerson('')); save(); render(); const ns = document.querySelectorAll('[data-name]'); ns[ns.length - 1].focus(); return; }
  if (b.id === 'copy') { const m = $('#msg'); const t = summaryText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => m.textContent = 'Summary copied – paste it in a message or note.', () => m.textContent = t); return; }
  if (b.id === 'pdf') { window.print(); return; }
  if (b.id === 'archive') { const t = summaryText(); const n = nisab(); const total = S.people.reduce((a,p) => a + (personCalc(p).due || 0), 0); HISTORY.push({date:S.zdate || 'Zakat year', total:n === null ? 'Nisab not set' : money2(total), savedAt:new Date().toLocaleString(), people:S.people.length, summary:t}); try { localStorage.setItem('zakat/history', JSON.stringify(HISTORY)); } catch(e) {} const m=$('#msg'); if(m) m.textContent='This year’s summary has been saved.'; return; }
  if (b.id === 'backup') { const payload={version:1,state:S,history:HISTORY}; const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='zakat-calculator-backup.json'; a.click(); URL.revokeObjectURL(url); return; }
  if (b.id === 'restore') { $('#restoreFile').click(); return; }
  if (b.dataset.history !== undefined) { const h=HISTORY[+b.dataset.history]; if(h) alert(h.summary); return; }
  if (b.id === 'reset') { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to clear amounts (names and rates are kept)'; return; } S.people.forEach(p => CATS.forEach(c => { p.items[c.k] = []; })); S.zdate = ''; save(); render(); return; }
});
document.addEventListener('change', e => { if(e.target.id==='portfolioFile' && e.target.files[0]) { importFile(e.target.files[0]); return; } if(e.target.id==='restoreFile' && e.target.files[0]) { const r=new FileReader(); r.onload=()=>{ try { const o=JSON.parse(r.result); const state=o.state || o; if(!state.people || !Array.isArray(state.people)) throw new Error('Invalid backup'); S=Object.assign(S,state); HISTORY=Array.isArray(o.history)?o.history:[]; save(); localStorage.setItem('zakat/history',JSON.stringify(HISTORY)); render(); alert('Backup restored successfully.'); } catch(err) { alert('Could not restore this backup file.'); } }; r.readAsText(e.target.files[0]); } });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
load(); render();
}
