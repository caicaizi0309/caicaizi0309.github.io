// Leaves — read-only handwritten journal (v4).
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const state={entries:[],view:'home',month:new Date(),selected:null,calendarMode:'month',calendarYear:new Date().getFullYear(),readerIndex:0,scanIndex:0,animating:false,searchOpen:false};
const dataUrl='../journal-data/index.json';
const imageRoot='../journal-images/';
const fmt=(date,options)=>new Intl.DateTimeFormat('zh-CN',options||{year:'numeric',month:'long',day:'numeric'}).format(new Date(date+'T12:00:00'));
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const image=e=>imageRoot+(e.pages&&e.pages[0]||'');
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
// Read-only immersive book reader. Always browse in ascending journal-date order.
function scannedMarkup(e,scan=0){
 const pages=e.pages||[],i=Math.max(0,Math.min(scan,pages.length-1));
 const arrows=pages.length>1?'<button type="button" data-scan="-1" aria-label="上一张扫描页">←</button><span>原纸页 '+(i+1)+' / '+pages.length+'</span><button type="button" data-scan="1" aria-label="下一张扫描页">→</button>':'<span>原始手写纸页 · 已裁剪校正</span>';
 return '<div class="reader-scanned"><img src="'+esc(imageRoot+pages[i])+'" alt="'+esc(fmt(e.date))+' 手写日记扫描页" draggable="false"><div class="scan-info">'+arrows+'</div></div>';
}
function transcriptMarkup(e){
 const tasks=(e.tasks||[]).map(t=>'<div>'+(t.done?'☑ ':'☐ ')+esc(t.text)+'</div>').join('');
 return '<div class="reader-transcript"><time>'+esc(fmt(e.date,{year:'numeric',month:'long',day:'numeric',weekday:'long'}))+'</time><h3>'+esc(e.title)+'</h3><p>'+esc(e.text||'（暂无文字转录）')+'</p>'+(tasks?'<section class="read-tasks"><h4>这一天提到的事</h4>'+tasks+'</section>':'')+((e.people||[]).length?'<div class="read-people">字里的人：'+e.people.map(esc).join('、')+'</div>':'')+(e.review?'<div class="read-note">✎ 初次转录，部分手写字迹仍待校对，请以原纸页为准。</div>':'')+'</div>';
}
function mobileMarkup(e,scan=0){
 const pages=e.pages||[],i=Math.max(0,Math.min(scan,pages.length-1));
 const arrows=pages.length>1?'<button type="button" data-scan="-1" aria-label="上一张扫描页">←</button><span>扫描页 '+(i+1)+' / '+pages.length+'</span><button type="button" data-scan="1" aria-label="下一张扫描页">→</button>':'<span>手写原稿 · 文字转录 ↓</span>';
 return '<div class="reader-mobile-sheet"><div class="reader-mobile-image"><img src="'+esc(imageRoot+pages[i])+'" alt="扫描的手写日记" draggable="false"></div><div class="scan-info">'+arrows+'</div>'+transcriptMarkup(e)+'</div>';
}
function renderReader(){
 const list=oldest(),e=list[state.readerIndex];if(!e)return;
 $('#readerLeft').innerHTML=scannedMarkup(e,state.scanIndex);
 $('#readerRight').innerHTML=mobile()?mobileMarkup(e,state.scanIndex):transcriptMarkup(e);
 $('#readerHeading').textContent=e.title;$('#readerCounter').textContent=(state.readerIndex+1)+' / '+list.length+' 篇';
 $('#readerDate').textContent=fmt(e.date);
 $('#readerPrev').disabled=state.readerIndex===0;$('#readerNext').disabled=state.readerIndex===list.length-1;
}
function openEntry(id){
 const idx=oldest().findIndex(e=>e.id===id);if(idx<0)return;
 state.readerIndex=idx;state.scanIndex=0;state.animating=false;renderReader();
 const dialog=$('#entryDialog');if(!dialog.open)dialog.showModal();
 $('#readerBook').focus({preventScroll:true});
}
function changeScan(delta){
 if(state.animating)return;const e=oldest()[state.readerIndex];if(!e)return;
 const to=Math.max(0,Math.min(e.pages.length-1,state.scanIndex+delta));
 if(to===state.scanIndex)return;state.scanIndex=to;renderReader();
}
function turnReader(delta){
 if(state.animating)return;
 const list=oldest(),current=list[state.readerIndex],target=state.readerIndex+delta;
 if(!current||target<0||target>=list.length)return;
 const next=list[target],book=$('#readerBook'),left=$('#readerLeft'),right=$('#readerRight');
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  state.readerIndex=target;state.scanIndex=0;renderReader();return;
 }
 state.animating=true;book.classList.add('is-animating');
 const sheet=document.createElement('div'),front=document.createElement('div'),back=document.createElement('div');
 sheet.className='flip-sheet '+(delta>0?'flip-next':'flip-prev');
 front.className='flip-side flip-front';back.className='flip-side flip-back';
 if(mobile()){
  right.innerHTML=mobileMarkup(next);front.innerHTML=mobileMarkup(current,state.scanIndex);back.innerHTML=mobileMarkup(next);
 }else if(delta>0){
  right.innerHTML=transcriptMarkup(next);front.innerHTML=transcriptMarkup(current);back.innerHTML=scannedMarkup(next);
 }else{
  left.innerHTML=scannedMarkup(next);front.innerHTML=scannedMarkup(current,state.scanIndex);back.innerHTML=transcriptMarkup(next);
 }
 sheet.append(front,back);book.append(sheet);
 let done=false;const finish=()=>{
  if(done)return;done=true;sheet.remove();book.classList.remove('is-animating');state.readerIndex=target;state.scanIndex=0;state.animating=false;renderReader();
 };
 sheet.addEventListener('animationend',finish,{once:true});setTimeout(finish,900);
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
 $('#entryDialog').addEventListener('click',e=>{if(e.target===$('#entryDialog'))$('#entryDialog').close()});
 $('#entryDialog').addEventListener('close',()=>{
  state.animating=false;$('#readerBook').classList.remove('is-animating');
  $$('.flip-sheet').forEach(el=>el.remove());
 });
 $('#readerPrev').onclick=()=>turnReader(-1);$('#readerNext').onclick=()=>turnReader(1);
 $('#readerBook').addEventListener('click',e=>{
  const scan=e.target.closest('[data-scan]');
  if(scan){e.preventDefault();changeScan(Number(scan.dataset.scan));return}
  const rect=e.currentTarget.getBoundingClientRect(),x=e.clientX-rect.left,edge=Math.min(rect.width*.1,48);
  if(x<edge)turnReader(-1);else if(x>rect.width-edge)turnReader(1);
 });
 let swipe=null;
 $('#readerBook').addEventListener('touchstart',e=>{
  const t=e.changedTouches[0];if(t)swipe={x:t.clientX,y:t.clientY};
 },{passive:true});
 $('#readerBook').addEventListener('touchend',e=>{
  if(!swipe)return;const t=e.changedTouches[0];if(!t)return;
  const dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;swipe=null;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.35)turnReader(dx<0?1:-1);
 },{passive:true});
 window.addEventListener('resize',()=>{if($('#entryDialog').open&&!state.animating)renderReader()});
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
  if(state.entries.length){
   const newest=latest()[0];
   if(!state.selected){state.month=new Date(newest.date+'T12:00:00');state.calendarYear=state.month.getFullYear()}
  }else{state.month=new Date();state.calendarYear=state.month.getFullYear()}
  $('#syncStatus').textContent='已更新 · '+state.entries.length+' 篇';
  setupYears();paintHome();paintArchive();paintCalendar();paintNotes();
  if(state.searchOpen)paintGlobalSearch();
  if(notify)showToast('档案已更新');
 }catch(err){console.error(err);$('#syncStatus').textContent='档案暂时无法读取';if(notify)showToast('读取失败，请检查网络后重试')}
}
bind();load();
