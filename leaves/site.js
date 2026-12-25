import {lang,t,msg,formatDate,monthName,yearName,weekdays,linkLang,localizeStatic,loadTranslations,displayEntry} from './i18n.js?v=9';
// Leaves v6: browsing and calendar only. All journal authoring happens offline.
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>Array.from(root.querySelectorAll(selector));
const state={entries:[],month:new Date(),year:new Date().getFullYear(),mode:'year'};
const dataURL='../journal-data/index.json',imageBase='../journal-images/';
const fmt=formatDate;
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const countWords=text=>String(text||'').match(/[\p{Script=Han}]|[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)?.length||0;
const latest=()=>[...state.entries].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
const short=(s,n=120)=>String(s||'').length>n?String(s).slice(0,n)+'…':String(s||'');
const match=(e,q)=>{const d=displayEntry(e);return [e.title,e.date,e.text,d.title,d.text,...(e.people||[])].join(' ').toLowerCase().includes(q)};
function goReader(id,from){location.assign(linkLang('./read.html?entry='+encodeURIComponent(id)+'&from='+encodeURIComponent(from||getView())))}
function getView(){const v=location.hash.replace('#','');return ['home','archive','calendar'].includes(v)?v:'home'}
function nav(){
 const view=getView();$$('.view').forEach(v=>v.classList.toggle('active',v.id===view));
 $$('[data-nav]').forEach(v=>{v.classList.toggle('active',v.dataset.nav===view);if(v.tagName==='A'&&v.closest('nav'))v.setAttribute('aria-current',v.dataset.nav===view?'page':'false')});
 if(view==='archive')renderArchive();if(view==='calendar')switchCalendar('year');
 $('#searchPanel').hidden=true;$('#openSearch').setAttribute('aria-expanded','false');
 window.scrollTo({top:0,behavior:'instant'});
}
function card(e){
 const shown=displayEntry(e);
 const b=document.createElement('button');b.className='entry-card';b.type='button';
 b.innerHTML='<div class="entry-card-body"><time>'+esc(fmt(e.date))+' · '+msg('words',{n:countWords(shown.text)})+'</time><h3>'+esc(shown.title)+'</h3><p>'+esc(short(shown.text,90))+'</p><span class="open-more">'+esc(t('阅读这一页 ↗'))+'</span></div>';
 b.onclick=()=>goReader(e.id,'home');return b;
}
function renderHome(){
 const box=$('#recentCards');box.replaceChildren();
 const entries=latest();$('#homeCount').textContent=msg('notebooks',{n:entries.length});
 entries.slice(0,6).forEach(e=>box.append(card(e)));
 if(!entries.length)box.innerHTML='<p class="empty">'+esc(t('还没有保存的日记。'))+'</p>';
}
function renderArchive(){
 const q=$('#archiveQuery').value.trim().toLowerCase(),year=$('#yearFilter').value,sort=$('#sortOrder').value;
 const rows=state.entries.filter(e=>(!year||e.date.startsWith(year))&&(!q||match(e,q)));
 const dateOrder=(a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id);
 rows.sort((a,b)=>{
  if(sort==='date-asc')return -dateOrder(a,b);
  if(sort.startsWith('length')){
   const aLength=countWords(displayEntry(a).text),bLength=countWords(displayEntry(b).text);
   return (aLength-bLength)*(sort==='length-asc'?1:-1)||dateOrder(a,b);
  }
  return dateOrder(a,b);
 });
 $('#archiveCount').textContent=msg('entries',{n:rows.length});
 $('#sortHint').textContent=t(({'date-desc':'最近的日记在上面','date-asc':'最早的日记在上面','length-desc':'文字较长的在上面','length-asc':'文字较短的在上面'})[sort]||'');
 const list=$('#timeline');list.replaceChildren();
 for(const e of rows){
  const shown=displayEntry(e);
  const b=document.createElement('button');b.className='timeline-item';b.type='button';
  b.innerHTML='<div class="timeline-copy"><time class="time-label">'+esc(fmt(e.date))+' · '+msg('words',{n:countWords(shown.text)})+'</time><h3>'+esc(shown.title)+'</h3><p>'+esc(String(shown.text||'').replace(/\s+/g,' ').trim())+'</p><span class="open-more">'+esc(t('翻开这页 ↗'))+'</span></div>';
  b.onclick=()=>goReader(e.id,'archive');list.append(b);
 }
 if(!rows.length)list.innerHTML='<p class="empty">'+esc(t('没有找到相应的日记。'))+'</p>';
}
function prepareYears(){
 const selector=$('#yearFilter'),previous=selector.value,years=[...new Set(state.entries.map(e=>e.date.slice(0,4)))].sort((a,b)=>b.localeCompare(a));
 selector.innerHTML='<option value="">'+esc(t('所有年份'))+'</option>'+years.map(y=>'<option value="'+esc(y)+'">'+esc(yearName(y))+'</option>').join('');
 selector.value=years.includes(previous)?previous:'';
}
function switchCalendar(mode){
 state.mode=mode;$('#monthMode').classList.toggle('active',mode==='month');$('#yearMode').classList.toggle('active',mode==='year');
 $('#monthMode').setAttribute('aria-pressed',String(mode==='month'));$('#yearMode').setAttribute('aria-pressed',String(mode==='year'));
 $('#monthCalendar').hidden=mode!=='month';$('#yearCalendar').hidden=mode!=='year';
 renderCalendar();
}
function renderCalendar(){if(state.mode==='year')renderYear();else renderMonth()}
function entriesOn(date){return state.entries.filter(e=>e.date===date)}
function openDay(date){
 const results=entriesOn(date);
 if(results.length)goReader(results[0].id,'calendar');
 else $('#calendarMeta').textContent=fmt(date)+' · '+t('没有日记');
}
function renderMonth(){
 const y=state.month.getFullYear(),m=state.month.getMonth(),prefix=y+'-'+String(m+1).padStart(2,'0'),entries=state.entries.filter(e=>e.date.startsWith(prefix));
 $('#monthLabel').textContent=monthName(y,m,true);
 $('#calendarMeta').innerHTML=esc(msg('calendar',{days:new Set(entries.map(e=>e.date)).size,n:entries.length}));
 const grid=$('#monthGrid');grid.replaceChildren();
 const today=key(new Date()),offset=(new Date(y,m,1).getDay()+6)%7;
 const count= Math.ceil((offset+new Date(y,m+1,0).getDate())/7)*7;
 for(let n=0;n<count;n++){
  const d=new Date(y,m,1-offset+n),date=key(d),has=entriesOn(date).length>0;
  const b=document.createElement('button');b.type='button';
  b.className=(d.getMonth()!==m?'other ':'')+(has?'has ':'')+(date===today?'today':'');
  b.textContent=d.getDate();b.title=date+(has?' · '+t('有日记'):'');
  b.setAttribute('aria-label',b.title);b.onclick=()=>{if(d.getMonth()!==m){state.month=new Date(d.getFullYear(),d.getMonth(),1);renderMonth()}openDay(date)};
  grid.append(b);
 }
}
function renderYear(){
 const y=state.year,entries=state.entries.filter(e=>e.date.startsWith(y+'-'));
 $('#yearLabel').textContent=yearName(y);
 $('#calendarMeta').innerHTML=esc(msg('calendar',{days:new Set(entries.map(e=>e.date)).size,n:entries.length}));
 const wrap=$('#miniMonths');wrap.replaceChildren();const today=key(new Date());
 for(let m=0;m<12;m++){
  const ym=y+'-'+String(m+1).padStart(2,'0'),inMonth=entries.filter(e=>e.date.startsWith(ym));
  const month=document.createElement('section');month.className='mini-month';
  const title=document.createElement('button');title.type='button';title.className='mini-title';
  title.innerHTML='<strong>'+esc(monthName(y,m))+'</strong><small>'+esc(msg('days',{days:new Set(inMonth.map(e=>e.date)).size}))+'</small>';
  title.onclick=()=>{state.month=new Date(y,m,1);switchCalendar('month')};month.append(title);
  const head=document.createElement('div');head.className='mini-header';head.innerHTML=weekdays.map(x=>'<span>'+x+'</span>').join('');month.append(head);
  const grid=document.createElement('div');grid.className='mini-grid';
  const offset=(new Date(y,m,1).getDay()+6)%7,last=new Date(y,m+1,0).getDate();
  for(let i=0;i<offset;i++){const s=document.createElement('span');s.className='blank';grid.append(s)}
  for(let d=1;d<=last;d++){
   const date=ym+'-'+String(d).padStart(2,'0'),has=entriesOn(date).length>0;
   const b=document.createElement('button');b.type='button';b.textContent=d;b.className=(has?'has ':'')+(date===today?'today':'');
   b.title=date+(has?' · '+t('有日记'):'');b.setAttribute('aria-label',b.title);
   b.onclick=()=>{if(has)openDay(date);else{state.month=new Date(y,m,1);switchCalendar('month')}};
   grid.append(b);
  }
  month.append(grid);wrap.append(month);
 }
}
function renderSearch(){
 const q=$('#globalSearch').value.trim().toLowerCase(),results=$('#searchResults');results.replaceChildren();
 if(!q){results.innerHTML='<p class="empty">'+esc(t('输入关键词，寻找写在纸上的日子。'))+'</p>';return}
 const hits=latest().filter(e=>match(e,q)).slice(0,12);
 for(const e of hits){
  const shown=displayEntry(e);
  const b=document.createElement('button');b.type='button';
  b.innerHTML='<time class="time-label">'+esc(fmt(e.date))+'</time><strong>'+esc(shown.title)+'</strong><small>'+esc(short(shown.text.replace(/\s+/g,' '),98))+'</small>';
  b.onclick=()=>goReader(e.id,getView());results.append(b);
 }
 if(!hits.length)results.innerHTML='<p class="empty">'+esc(t('没有找到匹配结果。'))+'</p>';
}
function toggleSearch(open){
 const panel=$('#searchPanel');panel.hidden=!open;$('#openSearch').setAttribute('aria-expanded',String(open));
 if(open){renderSearch();$('#globalSearch').focus()}
}
function bind(){
 window.addEventListener('hashchange',nav);
 $$('[data-nav]').forEach(a=>a.addEventListener('click',()=>{if(getView()===a.dataset.nav)nav()}));
 $('#reload').onclick=()=>load(true);
 $('#archiveQuery').oninput=renderArchive;$('#yearFilter').onchange=renderArchive;$('#sortOrder').onchange=renderArchive;
 $('#monthMode').onclick=()=>switchCalendar('month');$('#yearMode').onclick=()=>{state.year=state.month.getFullYear();switchCalendar('year')};
 $('#prevMonth').onclick=()=>{state.month=new Date(state.month.getFullYear(),state.month.getMonth()-1,1);renderMonth()};
 $('#nextMonth').onclick=()=>{state.month=new Date(state.month.getFullYear(),state.month.getMonth()+1,1);renderMonth()};
 $('#prevYear').onclick=()=>{state.year--;renderYear()};$('#nextYear').onclick=()=>{state.year++;renderYear()};
 $('#openSearch').onclick=()=>toggleSearch($('#searchPanel').hidden);
 $('#closeSearch').onclick=()=>toggleSearch(false);$('#globalSearch').oninput=renderSearch;
 document.addEventListener('pointerdown',e=>{if(!$('#searchPanel').hidden&&!e.target.closest('#searchPanel')&&!e.target.closest('#openSearch'))toggleSearch(false)});
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();toggleSearch(true)}
  if(e.key==='Escape')toggleSearch(false);
 });
}
async function load(notify=false){
 $('#status').textContent=t('正在读取日记…');
 try{
  const response=await fetch(dataURL+'?v='+Date.now(),{cache:'no-store'});if(!response.ok)throw new Error(String(response.status));
  const json=await response.json();if(!Array.isArray(json.entries))throw new Error('不支持的数据格式');
  await loadTranslations();
  state.entries=json.entries.filter(e=>e.id&&e.date&&Array.isArray(e.pages)&&e.pages.length);
  if(state.entries.length){const date=latest()[0].date;state.month=new Date(date+'T12:00:00');state.year=state.month.getFullYear()}
  prepareYears();renderHome();renderArchive();renderCalendar();nav();
  $('#status').textContent=msg('loaded',{n:state.entries.length});
  if(notify)$('#status').textContent=msg('updated',{n:state.entries.length});
 }catch(err){console.error(err);$('#status').textContent=t('读取失败，请检查网络后刷新')}
}
localizeStatic();bind();load();
