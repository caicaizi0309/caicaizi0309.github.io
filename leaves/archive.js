// Leaves — read-only handwritten journal (v4).
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const state={entries:[],view:'home',month:new Date(),selected:null,calendarMode:'month',calendarYear:new Date().getFullYear(),readerIndex:0,scanIndex:0,animating:false,searchOpen:false,readerPages:[],editTarget:null,scrollY:0,corrections:{}};
const dataUrl='../journal-data/index.json';
const imageRoot='../journal-images/';
const fmt=(date,options)=>new Intl.DateTimeFormat('zh-CN',options||{year:'numeric',month:'long',day:'numeric'}).format(new Date(date+'T12:00:00'));
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const image=e=>imageRoot+(e.pages&&e.pages[0]||'');
const correctionKey='leaves.corrections.v1';
const clone=x=>JSON.parse(JSON.stringify(x));
function restoreCorrections(){try{const val=JSON.parse(localStorage.getItem(correctionKey)||'{}');return val&&typeof val==='object'&&!Array.isArray(val)?val:{}}catch{return {}}}
function applyCorrections(){for(const e of state.entries){const c=state.corrections[e.id];if(c){if(typeof c.title==='string')e.title=c.title;if(typeof c.text==='string')e.text=c.text;if(Array.isArray(c.people))e.people=c.people}}}
function saveCorrections(){try{localStorage.setItem(correctionKey,JSON.stringify(state.corrections));return true}catch{return false}}

const latest=()=>[...state.entries].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
const oldest=()=>[...state.entries].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
const truncate=(s,n=85)=>String(s||'').length>n?String(s).slice(0,n)+'…':String(s||'');
const matches=(e,q)=>!q||[e.date,e.title,e.text,...(e.people||[]),...(e.tasks||[]).map(t=>t.text)].join(' ').toLowerCase().includes(q);
const mobile=()=>window.matchMedia('(max-width:740px)').matches;
function showToast(text){const n=$('#toast');n.textContent=text;n.classList.add('visible');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>n.classList.remove('visible'),3000)}
function nav(name){
 state.view=name;$$('.view').forEach(v=>v.classList.toggle('active',v.id===name));
 $$('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===name));
 if(name==='archive')paintArchive();if(name==='calendar')paintCalendar();if(name==='notes')paintNotes();
 if(state.searchOpen)toggleSearch(false);
 window.scrollTo({top:0,behavior:'smooth'});
}
function card(e){
 const b=document.createElement('button');b.className='entry-card';
 b.innerHTML='<div class="card-photo"><img loading="lazy" alt="手写日记扫描页" src="'+esc(image(e))+'">'+(e.pages.length>1?'<span class="photo-count">'+e.pages.length+' 页</span>':'')+'</div><div class="card-body"><time class="card-date">'+esc(e.date)+'</time><h3>'+esc(e.title)+'</h3><p>'+esc(truncate(e.text))+'</p><span class="card-arrow">翻开这页 →</span></div>';
 b.onclick=()=>openEntry(e.id);return b;
}
function paintHome(){
 const entries=latest();$('#countMeta').textContent=entries.length+' 篇手记';
 $('#dateMeta').textContent=entries.length?'从 '+entries[entries.length-1].date+' 开始':'等待第一片叶子';
 const box=$('#recentCards');box.replaceChildren();
 entries.slice(0,3).forEach(e=>box.append(card(e)));
 if(!entries.length)box.innerHTML='<p class="empty">日记尚未加入档案。</p>';
}
function paintArchive(){
 const q=$('#search').value.trim().toLowerCase(),year=$('#yearFilter').value,mode=$('#sortOrder').value;
 const entries=state.entries.filter(e=>(!year||e.date.startsWith(year))&&matches(e,q));
 const dateCompare=(a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id);
 entries.sort((a,b)=>{
  if(mode==='date-asc')return -dateCompare(a,b);
  if(mode==='length-asc'||mode==='length-desc'){
   const left=(a.text||'').replace(/\s/g,'').length,right=(b.text||'').replace(/\s/g,'').length;
   const result=(left-right)*(mode==='length-asc'?1:-1);
   return result||dateCompare(a,b);
  }
  return dateCompare(a,b);
 });
 $('#filterCount').textContent=entries.length+' 篇日记';
 $('#sortHint').textContent=({'date-desc':'最新的日记在最上面','date-asc':'最早的日记在最上面','length-desc':'文字最长的在最上面','length-asc':'文字最短的在最上面'})[mode]||'最新的日记在最上面';
 const box=$('#timeline');box.replaceChildren();
 for(const e of entries){
  const b=document.createElement('button');b.className='timeline-item';
  b.innerHTML='<div class="timeline-paper"><img loading="lazy" alt="" src="'+esc(image(e))+'"><div><time>'+esc(fmt(e.date))+'</time><h3>'+esc(e.title)+'</h3><p>'+esc(truncate(e.text,115))+'</p><span class="enter">阅读这篇 ↗</span></div></div>';
  b.onclick=()=>openEntry(e.id);box.append(b);
 }
 if(!entries.length)box.innerHTML='<p class="empty">没有找到符合条件的日记。</p>';
}
function setupYears(){
 const years=[...new Set(state.entries.map(e=>e.date.slice(0,4)))].sort((a,b)=>b.localeCompare(a));
 const old=$('#yearFilter').value;
 $('#yearFilter').innerHTML='<option value="">所有年份</option>'+years.map(y=>'<option value="'+esc(y)+'">'+esc(y)+' 年</option>').join('');
 $('#yearFilter').value=years.includes(old)?old:'';
}
function paintCalendar(){
 const yearView=state.calendarMode==='year';
 $('#showMonth').classList.toggle('active',!yearView);$('#showYear').classList.toggle('active',yearView);
 $('#showMonth').setAttribute('aria-pressed',String(!yearView));
 $('#showYear').setAttribute('aria-pressed',String(yearView));
 $('#monthView').hidden=yearView;$('#yearView').hidden=!yearView;$('#dayResults').hidden=yearView;
 if(yearView){paintYear();return}
 const y=state.month.getFullYear(),m=state.month.getMonth(),prefix=y+'-'+String(m+1).padStart(2,'0');
 $('#monthLabel').textContent=y+' 年 '+(m+1)+' 月';
 const entries=state.entries.filter(e=>e.date.startsWith(prefix));
 $('#calendarStats').innerHTML='<span><strong>'+new Set(entries.map(e=>e.date)).size+'</strong> 天写过日记</span><span><strong>'+entries.length+'</strong> 篇手记</span><span>'+y+' 年 '+(m+1)+' 月</span>';
 const offset=(new Date(y,m,1).getDay()+6)%7,grid=$('#monthGrid'),today=monthKey(new Date());
 grid.replaceChildren();
 for(let n=0;n<42;n++){
  const d=new Date(y,m,1-offset+n),key=monthKey(d),count=state.entries.filter(e=>e.date===key).length;
  const day=document.createElement('button');
  day.className='day'+(d.getMonth()!==m?' other':'')+(count?' has':'')+(key===today?' today':'')+(key===state.selected?' selected':'');
  day.textContent=d.getDate();day.title=key+(count?' · '+count+' 篇日记':'');
  day.setAttribute('aria-label',day.title);
  day.onclick=()=>{state.selected=key;if(d.getMonth()!==m)state.month=new Date(d.getFullYear(),d.getMonth(),1);paintCalendar()};
  grid.append(day);
 }
 const box=$('#dayResults');box.replaceChildren();
 if(state.selected&&state.selected.startsWith(prefix)){
  const heading=document.createElement('h3');heading.textContent=fmt(state.selected);box.append(heading);
  const matching=state.entries.filter(e=>e.date===state.selected);
  if(matching.length)for(const e of matching){
   const b=document.createElement('button');b.className='day-result';b.textContent=e.title+' →';b.onclick=()=>openEntry(e.id);box.append(b);
  }
  else{const p=document.createElement('p');p.className='empty';p.textContent='这一天没有收录日记。';box.append(p)}
 }
}
function paintYear(){
 const y=state.calendarYear,annual=state.entries.filter(e=>e.date.startsWith(y+'-'));
 $('#yearLabel').textContent=y+' 年';
 $('#calendarStats').innerHTML='<span><strong>'+new Set(annual.map(e=>e.date)).size+'</strong> 天写过日记</span><span><strong>'+annual.length+'</strong> 篇手记</span><span>'+y+' 年度记录</span>';
 const wrap=$('#yearGrid');wrap.replaceChildren();
 for(let m=0;m<12;m++){
  const prefix=y+'-'+String(m+1).padStart(2,'0'),entries=annual.filter(e=>e.date.startsWith(prefix));
  const section=document.createElement('section');section.className='year-month';
  const title=document.createElement('button');title.type='button';title.className='year-month-title';
  title.innerHTML='<strong>'+(m+1)+' 月</strong><small>'+new Set(entries.map(e=>e.date)).size+' 天 · '+entries.length+' 篇 ↗</small>';
  title.onclick=()=>openMonth(y,m);section.append(title);
  const names=document.createElement('div');names.className='year-mini-head';
  names.innerHTML=['一','二','三','四','五','六','日'].map(x=>'<span>'+x+'</span>').join('');section.append(names);
  const grid=document.createElement('div');grid.className='year-mini-days';
  const blanks=(new Date(y,m,1).getDay()+6)%7,last=new Date(y,m+1,0).getDate();
  for(let b=0;b<blanks;b++){const blank=document.createElement('span');blank.className='year-mini-day blank';grid.append(blank)}
  for(let d=1;d<=last;d++){
   const key=prefix+'-'+String(d).padStart(2,'0'),count=entries.filter(e=>e.date===key).length;
   const day=document.createElement('button');day.type='button';
   day.className='year-mini-day'+(count?' has':'')+(key===monthKey(new Date())?' today':'');
   day.textContent=d;day.title=key+(count?' · '+count+' 篇日记':'');day.setAttribute('aria-label',day.title);
   day.onclick=()=>{state.selected=key;openMonth(y,m)};grid.append(day);
  }
  section.append(grid);wrap.append(section);
 }
}
function openMonth(y,m){state.month=new Date(y,m,1);state.calendarYear=y;state.calendarMode='month';paintCalendar()}
function paintNotes(){
 const tasks=latest().flatMap(e=>(e.tasks||[]).map(t=>({...t,date:e.date,title:e.title,id:e.id})));
 $('#totalEntries').textContent=state.entries.length;$('#totalDays').textContent=new Set(state.entries.map(e=>e.date)).size;$('#totalTasks').textContent=tasks.length;
 const box=$('#tasksList');box.replaceChildren();
 for(const t of tasks){const b=document.createElement('button');b.className='task-item';b.innerHTML='<span class="task-check">'+(t.done?'✓':'·')+'</span><span class="task-copy"><b>'+esc(t.text)+'</b><small>'+esc(fmt(t.date))+' · '+esc(t.title)+'</small></span><span class="task-arrow">↗</span>';b.onclick=()=>openEntry(t.id);box.append(b)}
 if(!tasks.length)box.innerHTML='<p class="empty">这些纸页里暂时没有发现明确的待办事项。</p>';
}
// Each physical scan is one turnable page, irrespective of the number of dated entries it holds.
function rebuildReaderPages(){
 const pages=new Map();
 for(const entry of oldest()){
  for(const file of entry.pages||[]){
   if(!pages.has(file))pages.set(file,{file,entries:[],date:entry.date});
   const p=pages.get(file);if(!p.entries.some(x=>x.id===entry.id))p.entries.push(entry);
   if(entry.date<p.date)p.date=entry.date;
  }
 }
 state.readerPages=[...pages.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.file.localeCompare(b.file));
}
function readerPage(){return state.readerPages[state.readerIndex]}
function renderReader(){
 const p=readerPage();if(!p)return;
 $('#readerPhoto').src=imageRoot+p.file;
 $('#readerPhoto').alt='手写日记纸页 '+(state.readerIndex+1);
 const dates=p.entries.map(e=>e.date).sort();
 $('#readerHeading').textContent=dates.length>1?fmt(dates[0])+' — '+fmt(dates[dates.length-1]):fmt(dates[0]);
 $('#readerCounter').textContent=(state.readerIndex+1)+' / '+state.readerPages.length+' 页';
 $('#readerDate').textContent=dates.length>1?dates.map(d=>d.slice(5)).join(' · '):fmt(dates[0]);
 $('#readerPrev').disabled=state.readerIndex===0;
 $('#readerNext').disabled=state.readerIndex===state.readerPages.length-1;
 paintTranscript();
}
function lockDocumentScroll(){
 state.scrollY=window.scrollY;
 document.body.classList.add('reader-open');
 document.body.style.top='-'+state.scrollY+'px';
}
function unlockDocumentScroll(){
 document.body.classList.remove('reader-open');document.body.style.top='';
 window.scrollTo(0,state.scrollY);
}
function openEntry(id){
 const entry=state.entries.find(e=>e.id===id);if(!entry)return;
 let target=state.readerPages.findIndex(p=>p.entries.some(e=>e.id===id));
 if(target<0)return;
 state.readerIndex=target;state.animating=false;
 $('#transcriptPanel').hidden=true;$('#openTranscript').setAttribute('aria-expanded','false');
 $('#correctionForm').hidden=true;$('#transcriptList').hidden=false;$('#correctionExport').hidden=false;
 renderReader();const dialog=$('#entryDialog');
 if(!dialog.open){lockDocumentScroll();dialog.showModal()}
 $('#readerBook').focus({preventScroll:true});
}
function paintTranscript(){
 const p=readerPage();if(!p)return;
 const box=$('#transcriptList');box.replaceChildren();
 for(const entry of p.entries.sort((a,b)=>a.date.localeCompare(b.date))){
  const article=document.createElement('article');article.className='transcript-item';
  const date=document.createElement('time');date.textContent=fmt(entry.date);article.append(date);
  const title=document.createElement('h3');title.textContent=entry.title;article.append(title);
  const paragraph=document.createElement('p');paragraph.textContent=entry.text||'（暂无转录文字）';article.append(paragraph);
  if((entry.people||[]).length){const ppl=document.createElement('p');ppl.className='read-people';ppl.textContent='人物：'+entry.people.join('、');article.append(ppl)}
  if(entry.review){const note=document.createElement('p');note.className='read-note';note.textContent='✎ 初次转录，存在待校对的文字';article.append(note)}
  const edit=document.createElement('button');edit.type='button';edit.textContent='人工校对 ✎';edit.onclick=()=>editEntry(entry.id);article.append(edit);box.append(article);
 }
}
function toggleTranscript(show){
 const next=typeof show==='boolean'?show:$('#transcriptPanel').hidden;
 $('#transcriptPanel').hidden=!next;$('#openTranscript').setAttribute('aria-expanded',String(next));
 if(!next)cancelCorrection();
}
function editEntry(id){
 const e=state.entries.find(x=>x.id===id);if(!e)return;
 state.editTarget=id;$('#correctionId').value=id;$('#correctionDate').textContent=fmt(e.date);
 $('#correctionTitle').value=e.title;$('#correctionPeople').value=(e.people||[]).join('、');$('#correctionText').value=e.text||'';
 $('#correctionForm').hidden=false;$('#transcriptList').hidden=true;$('#correctionExport').hidden=true;
 $('#correctionText').focus();
}
function cancelCorrection(){
 state.editTarget=null;$('#correctionForm').hidden=true;
 $('#transcriptList').hidden=false;$('#correctionExport').hidden=false;
}
function submitCorrection(event){
 event.preventDefault();const id=$('#correctionId').value;
 const e=state.entries.find(x=>x.id===id);if(!e)return;
 const title=$('#correctionTitle').value.trim(),text=$('#correctionText').value.trim();
 if(!title||!text){showToast('标题和文字不能为空');return}
 const people=[...new Set($('#correctionPeople').value.split(/[，,、\n]/).map(x=>x.trim()).filter(Boolean))];
 state.corrections[id]={title,text,people,editedAt:new Date().toISOString()};
 if(!saveCorrections()){showToast('此浏览器无法保存校对，请先复制内容');return}
 e.title=title;e.text=text;e.people=people;
 cancelCorrection();paintTranscript();paintHome();paintArchive();paintNotes();
 $('#correctionStatus').textContent=Object.keys(state.corrections).length+' 篇有本机修订。要同步其他设备，请导出校对文件交给我。';
 showToast('修订已保存在此设备（尚未同步 GitHub）');
}
function exportPayload(){
 return {version:1,source:'leaves-manual-corrections',exportedAt:new Date().toISOString(),entries:Object.entries(state.corrections).map(([id,correction])=>({id,...correction}))};
}
function exportCorrections(){
 const payload=exportPayload();
 if(!payload.entries.length){showToast('还没有要导出的校对内容');return}
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
 const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='leaves-corrections-'+new Date().toISOString().slice(0,10)+'.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
 showToast('校对文件已导出，可交给我合并到 GitHub');
}
async function copyCorrections(){
 const payload=exportPayload();
 if(!payload.entries.length){showToast('还没有要复制的校对内容');return}
 try{await navigator.clipboard.writeText(JSON.stringify(payload,null,2));showToast('已复制校对内容')}catch{showToast('复制失败，请使用导出校对文件')}
}
function turnReader(step){
 if(state.animating)return;
 const target=state.readerIndex+step;if(target<0||target>=state.readerPages.length)return;
 const stage=$('#readerBook'),oldSrc=$('#readerPhoto').src;
 state.animating=true;
 state.readerIndex=target;renderReader();
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){state.animating=false;return}
 const overlay=document.createElement('div');overlay.className='page-turn-overlay '+(step>0?'next':'prev');
 const img=document.createElement('img');img.src=oldSrc;img.alt='正在翻过的日记纸页';overlay.append(img);stage.append(overlay);
 let finished=false;const clean=()=>{if(finished)return;finished=true;overlay.remove();state.animating=false};
 overlay.addEventListener('animationend',clean,{once:true});setTimeout(clean,760);
}
function toggleSearch(force){
 const visible=typeof force==='boolean'?force:!state.searchOpen;state.searchOpen=visible;
 $('#globalSearchPanel').hidden=!visible;$('#openGlobalSearch').setAttribute('aria-expanded',String(visible));
 if(visible){paintGlobalSearch();$('#globalSearchInput').focus()}
 else $('#openGlobalSearch').focus({preventScroll:true});
}
function paintGlobalSearch(){
 const q=$('#globalSearchInput').value.trim().toLowerCase(),box=$('#globalSearchResults');box.replaceChildren();
 if(!q){box.innerHTML='<p class="empty">输入日期、词语或人物，寻找写下来的日子。</p>';return}
 const list=latest().filter(e=>matches(e,q)).slice(0,6);
 for(const e of list){
  const b=document.createElement('button');b.className='search-hit';
  b.innerHTML='<time>'+esc(fmt(e.date))+'</time><strong>'+esc(e.title)+'</strong><small>'+esc(truncate(e.text.replace(/\s+/g,' '),95))+'</small>';
  b.onclick=()=>{toggleSearch(false);openEntry(e.id)};box.append(b);
 }
 if(!list.length)box.innerHTML='<p class="empty">没有找到符合关键词的日记。</p>';
}
function bind(){
 $$('[data-nav]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();nav(b.dataset.nav)}));
 $('#reload').onclick=()=>load(true);
 $('#search').oninput=paintArchive;$('#yearFilter').onchange=paintArchive;$('#sortOrder').onchange=paintArchive;
 $('#showMonth').onclick=()=>{state.calendarMode='month';paintCalendar()};
 $('#showYear').onclick=()=>{state.calendarMode='year';state.calendarYear=state.month.getFullYear();paintCalendar()};
 $('#prevMonth').onclick=()=>{state.month=new Date(state.month.getFullYear(),state.month.getMonth()-1,1);paintCalendar()};
 $('#nextMonth').onclick=()=>{state.month=new Date(state.month.getFullYear(),state.month.getMonth()+1,1);paintCalendar()};
 $('#prevYear').onclick=()=>{state.calendarYear--;paintCalendar()};
 $('#nextYear').onclick=()=>{state.calendarYear++;paintCalendar()};
 $('#closeDialog').onclick=()=>$('#entryDialog').close();
 $('#entryDialog').addEventListener('cancel',()=>{});
 $('#entryDialog').addEventListener('close',()=>{
  state.animating=false;$$('.page-turn-overlay').forEach(x=>x.remove());unlockDocumentScroll();
 });
 $('#entryDialog').addEventListener('click',e=>{if(e.target===$('#entryDialog'))$('#entryDialog').close()});
 $('#readerPrev').onclick=()=>turnReader(-1);$('#readerNext').onclick=()=>turnReader(1);
 $('#openTranscript').onclick=()=>toggleTranscript();
 $('#closeTranscript').onclick=()=>toggleTranscript(false);
 $('#correctionForm').addEventListener('submit',submitCorrection);
 $('#cancelCorrection').onclick=cancelCorrection;
 $('#exportCorrections').onclick=exportCorrections;
 $('#copyCorrections').onclick=copyCorrections;
 let swipe=null;
 $('#readerBook').addEventListener('touchstart',e=>{const t=e.changedTouches[0];if(t)swipe={x:t.clientX,y:t.clientY}},{passive:true});
 $('#readerBook').addEventListener('touchend',e=>{
  if(!swipe)return;const t=e.changedTouches[0];if(!t)return;
  const dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;swipe=null;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3)turnReader(dx<0?1:-1);
 },{passive:true});
 $('#openGlobalSearch').onclick=()=>toggleSearch();
 $('#closeGlobalSearch').onclick=()=>toggleSearch(false);
 $('#globalSearchInput').oninput=paintGlobalSearch;
 $('#seeAllResults').onclick=()=>{
  $('#search').value=$('#globalSearchInput').value;$('#yearFilter').value='';toggleSearch(false);nav('archive');
 };
 document.addEventListener('pointerdown',e=>{
  if(state.searchOpen&&!e.target.closest('#globalSearchPanel')&&!e.target.closest('#openGlobalSearch'))toggleSearch(false);
 });
 document.addEventListener('keydown',e=>{
  const typing=e.target.matches('input,textarea,[contenteditable="true"]');
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();toggleSearch(true)}
  else if(e.key==='Escape'&&state.searchOpen){e.preventDefault();toggleSearch(false)}
  else if(e.key==='/'&&!typing&&!$('#entryDialog').open){e.preventDefault();toggleSearch(true)}
  else if($('#entryDialog').open&&!typing){
   if(e.key==='ArrowRight'){e.preventDefault();turnReader(1)}
   else if(e.key==='ArrowLeft'){e.preventDefault();turnReader(-1)}
  }
 });
}
async function load(notify=false){
 $('#syncStatus').textContent='正在读取档案…';
 try{
  const response=await fetch(dataUrl+'?v='+Date.now(),{cache:'no-store'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();if(!Array.isArray(data.entries))throw new Error('不支持的数据格式');
  state.entries=data.entries.filter(e=>e.id&&e.date&&Array.isArray(e.pages)&&e.pages.length);
  state.corrections=restoreCorrections();applyCorrections();rebuildReaderPages();
  if(state.entries.length){
   const newest=latest()[0];
   if(!state.selected){state.month=new Date(newest.date+'T12:00:00');state.calendarYear=state.month.getFullYear()}
  }else{state.month=new Date();state.calendarYear=state.month.getFullYear()}
  $('#syncStatus').textContent='已更新 · '+state.entries.length+' 篇';
  setupYears();paintHome();paintArchive();paintCalendar();paintNotes();
  $('#correctionStatus').textContent=Object.keys(state.corrections).length?'本机有 '+Object.keys(state.corrections).length+' 篇校对记录，可导出同步':'可以逐篇核对手写原稿与识别文字。';
  if(state.searchOpen)paintGlobalSearch();
  if(notify)showToast('档案已更新');
 }catch(err){console.error(err);$('#syncStatus').textContent='档案暂时无法读取';if(notify)showToast('读取失败，请检查网络后重试')}
}
bind();load();
