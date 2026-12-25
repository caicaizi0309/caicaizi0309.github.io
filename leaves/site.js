import {lang,t,msg,formatDate,monthName,yearName,weekdays,linkLang,localizeStatic,loadTranslations,displayEntry,searchVariants} from './i18n.js?v=17';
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
function goReader(id,from){
 const view=from||getView(),params=new URLSearchParams({entry:id,from:view});
 if(view==='calendar'){params.set('cal',state.mode==='month'?key(state.month).slice(0,7):String(state.year))}
 if(view==='home'){try{sessionStorage.setItem('leaves.home.return',JSON.stringify({year:$('#yearFilter').value,sort:$('#sortOrder').value,scroll:window.scrollY}))}catch{}params.set('returnHome','1')}
 location.assign(linkLang('./read.html?'+params.toString()))
}
function getView(){const v=location.hash.replace('#','');return ['home','search','calendar'].includes(v)?v:'home'}
function nav(){
 closeFilters();
 const view=getView();$$('.view').forEach(v=>v.classList.toggle('active',v.id===view));
 $$('[data-nav]').forEach(v=>{v.classList.toggle('active',v.dataset.nav===view);if(v.tagName==='A'&&v.closest('nav'))v.setAttribute('aria-current',v.dataset.nav===view?'page':'false')});
 if(view==='home')renderHome();if(view==='search')renderSearch();if(view==='calendar')switchCalendar('year');
 window.scrollTo({top:0,behavior:'instant'});
}
function renderHome(){
 syncFilters();
 const year=$('#yearFilter').value,sort=$('#sortOrder').value;
 const rows=state.entries.filter(e=>!year||e.date.startsWith(year));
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
 const list=$('#timeline');list.replaceChildren();let group='';
 for(const e of rows){
  const month=e.date.slice(0,7);
  if(sort.startsWith('date')&&month!==group){group=month;const heading=document.createElement('h2');heading.className='timeline-month';heading.textContent=monthName(Number(month.slice(0,4)),Number(month.slice(5,7))-1,true);list.append(heading)}
  const shown=displayEntry(e);
  const b=document.createElement('button');b.className='timeline-item';b.type='button';
  b.innerHTML='<div class="timeline-copy"><time class="time-label">'+esc(fmt(e.date))+' · '+msg('words',{n:countWords(shown.text)})+'</time><h3>'+esc(shown.title)+'</h3><p>'+esc(String(shown.text||'').replace(/\s+/g,' ').trim())+'</p></div><span class="timeline-arrow" aria-hidden="true">›</span>';
  b.onclick=()=>goReader(e.id,'home');list.append(b);
 }
 if(!rows.length)list.innerHTML='<p class="empty">'+esc(t('没有找到相应的日记。'))+'</p>';
}
function prepareYears(){
 const years=[...new Set(state.entries.map(e=>e.date.slice(0,4)))].sort((a,b)=>b.localeCompare(a));
 for(const selector of [$('#yearFilter'),$('#searchYear')]){const previous=selector.value;selector.innerHTML='<option value="">'+esc(t('所有年份'))+'</option>'+years.map(y=>'<option value="'+esc(y)+'">'+esc(yearName(y))+'</option>').join('');selector.value=years.includes(previous)?previous:'';}
}
function switchCalendar(mode){
 if(mode==='month'&&state.mode==='year'&&state.month.getFullYear()!==state.year)state.month=new Date(state.year,state.month.getMonth(),1);
 state.mode=mode;$('#monthToolbar').hidden=mode!=='month';$('#yearToolbar').hidden=mode!=='year';$('#monthMode').classList.toggle('active',mode==='month');$('#yearMode').classList.toggle('active',mode==='year');
 $('#monthMode').setAttribute('aria-pressed',String(mode==='month'));$('#yearMode').setAttribute('aria-pressed',String(mode==='year'));
 $('#monthCalendar').hidden=mode!=='month';$('#yearCalendar').hidden=mode!=='year';
 renderCalendar();
}
let calendarBusy=false,yearScroll=0;
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function calendarMorph(source,update,destination){
 if(calendarBusy)return;
 if(!source||reducedMotion()){update();return}
 const first=source.getBoundingClientRect();
 if(!first.width||!first.height){update();return}
 calendarBusy=true;
 const root=document.documentElement;
 root.classList.add('calendar-morphing');
 const done=()=>{root.classList.remove('calendar-morphing');calendarBusy=false};
 const fallback=()=>{
  update();const target=destination();
  if(!target||!target.animate){done();return}
  const last=target.getBoundingClientRect();
  const sx=Math.max(.12,first.width/Math.max(1,last.width)),sy=Math.max(.12,first.height/Math.max(1,last.height));
  const dx=first.left-last.left,dy=first.top-last.top;
  const animation=target.animate([{transformOrigin:'top left',transform:'translate('+dx+'px,'+dy+'px) scale('+sx+','+sy+')',opacity:.72},{transformOrigin:'top left',transform:'none',opacity:1}],{duration:370,easing:'cubic-bezier(.22,.75,.2,1)'});
  animation.finished.catch(()=>{}).finally(done);
 };
 if(typeof document.startViewTransition!=='function'){fallback();return}
 source.style.viewTransitionName='calendar-focus';
 try{
  const transition=document.startViewTransition(()=>{
   source.style.viewTransitionName='';
   update();
   const target=destination();if(target)target.style.viewTransitionName='calendar-focus';
  });
  transition.finished.catch(()=>{}).finally(()=>{source.style.viewTransitionName='';const target=destination();if(target)target.style.viewTransitionName='';done()});
 }catch{source.style.viewTransitionName='';fallback()}
}
function showMonth(y,m,source){
 if(calendarBusy)return;
 yearScroll=window.scrollY;
 calendarMorph(source,()=>{state.year=y;state.month=new Date(y,m,1);switchCalendar('month');window.scrollTo({top:0,behavior:'instant'})},()=>$('#monthCalendar'));
}
function showYear(){
 if(calendarBusy||state.mode==='year')return;
 const y=state.month.getFullYear(),m=state.month.getMonth();
 calendarMorph($('#monthCalendar'),()=>{state.year=y;switchCalendar('year');const target=$('.mini-month[data-month="'+m+'"]');if(target){window.scrollTo({top:yearScroll,behavior:'instant'});const r=target.getBoundingClientRect();if(r.bottom<100||r.top>innerHeight-80)target.scrollIntoView({block:'center',behavior:'instant'})}},()=>$('.mini-month[data-month="'+m+'"]'));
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
 const count=42;
 for(let n=0;n<count;n++){
  const d=new Date(y,m,1-offset+n),date=key(d),has=entriesOn(date).length>0;
  const b=document.createElement('button');b.type='button';
  b.className=(d.getMonth()!==m?'other ':'')+(has?'has ':'')+(date===today?'today':'');
  b.textContent=d.getDate();b.title=date+(has?' · '+t('有日记'):'');
  b.setAttribute('aria-label',b.title);if(date===today)b.setAttribute('aria-current','date');b.onclick=()=>{if(d.getMonth()!==m){state.month=new Date(d.getFullYear(),d.getMonth(),1);renderMonth()}openDay(date)};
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
  const month=document.createElement('section');month.className='mini-month';month.dataset.month=String(m);
  month.addEventListener('click',e=>{if(!e.target.closest('button'))showMonth(y,m,month)});
  const title=document.createElement('button');title.type='button';title.className='mini-title';
  const days=new Set(inMonth.map(e=>e.date)).size;
  title.innerHTML='<strong>'+esc(monthName(y,m))+'</strong>'+(days?'<small>'+esc(msg('days',{days}))+'</small>':'');
  title.onclick=()=>showMonth(y,m,month);month.append(title);
  const head=document.createElement('div');head.className='mini-header';head.innerHTML=weekdays.map(x=>'<span>'+x+'</span>').join('');month.append(head);
  const grid=document.createElement('div');grid.className='mini-grid';
  const offset=(new Date(y,m,1).getDay()+6)%7,last=new Date(y,m+1,0).getDate();
  for(let i=0;i<offset;i++){const s=document.createElement('span');s.className='blank';grid.append(s)}
  for(let d=1;d<=last;d++){
   const date=ym+'-'+String(d).padStart(2,'0'),has=entriesOn(date).length>0;
   const b=document.createElement('button');b.type='button';b.textContent=d;b.className=(has?'has ':'')+(date===today?'today':'');
   b.title=date+(has?' · '+t('有日记'):'');b.setAttribute('aria-label',b.title);if(date===today)b.setAttribute('aria-current','date');
   b.onclick=()=>{if(has)openDay(date);else showMonth(y,m,month)};
   grid.append(b);
  }
  while(grid.children.length<42){const blank=document.createElement('span');blank.className='blank';blank.setAttribute('aria-hidden','true');grid.append(blank)}
  month.append(grid);wrap.append(month);
 }
}
const flatten=value=>String(value||'').replace(/\s+/g,' ').trim();
const contains=(value,q)=>String(value||'').toLowerCase().includes(q.toLowerCase());
function highlight(value,q){
 const str=String(value||'');if(!q)return esc(str);
 const regex=new RegExp(q.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&'),'giu');
 let out='',last=0;for(const m of str.matchAll(regex)){out+=esc(str.slice(last,m.index))+'<mark>'+esc(m[0])+'</mark>';last=m.index+m[0].length}return out+esc(str.slice(last));
}
function snippet(value,q){
 const body=flatten(value),i=q?body.toLowerCase().indexOf(q.toLowerCase()):-1;
 if(i<0)return body.slice(0,180)+(body.length>180?'…':'');
 const start=Math.max(0,i-38),end=Math.min(body.length,i+q.length+115);
 return (start?'…':'')+body.slice(start,end)+(end<body.length?'…':'');
}
function searchHit(e,q){
 const shown=displayEntry(e),variants=searchVariants(e);
 if(!q)return {title:shown.title,text:snippet(shown.text,''),language:lang};
 for(const v of variants)if(contains(flatten(v.text),q)||contains(v.title,q))return {title:v.title,text:snippet(v.text,q),language:v.language};
 const people=(e.people||[]).join(', ');
 if(contains(people,q))return {title:shown.title,text:people,language:lang};
 if(contains(e.date,q)||contains(fmt(e.date),q))return {title:shown.title,text:snippet(shown.text,''),language:lang};
 return null;
}
const searchStorage='leaves.search.v1';
function saveSearch(){try{sessionStorage.setItem(searchStorage,JSON.stringify({q:$('#globalSearch').value,year:$('#searchYear').value,date:$('#searchDate').value}))}catch{}}
function restoreSearch(){try{const v=JSON.parse(sessionStorage.getItem(searchStorage)||'{}');$('#globalSearch').value=v.q||'';$('#searchYear').value=v.year||'';$('#searchDate').value=v.date||''}catch{}}
function renderSearch(){
 syncFilters();
 const q=flatten($('#globalSearch').value),year=$('#searchYear').value,date=$('#searchDate').value,results=$('#searchResults');results.replaceChildren();saveSearch();
 const active=Boolean(q||year||date);$('#search').classList.toggle('has-query',active);$('#clearSearch').hidden=!active;
 if(!active){$('#searchCount').textContent='';return}
 let n=0;
 for(const e of latest()){
  if((year&&!e.date.startsWith(year))||(date&&e.date!==date))continue;
  const hit=searchHit(e,q);if(!hit)continue;n++;
  const el=document.createElement('button');el.type='button';el.className='search-result';
  const note=hit.language!==lang?' · '+t({zh:'中文匹配',en:'英文匹配',es:'西语匹配'}[hit.language]):'';
  el.innerHTML='<time class="time-label">'+highlight(fmt(e.date),q)+esc(note)+'</time><h3>'+highlight(hit.title,q)+'</h3><p>'+highlight(hit.text,q)+'</p><span class="open-more">'+esc(t('翻开这页 ↗'))+'</span>';
  el.onclick=()=>goReader(e.id,'search');results.append(el);
 }
 $('#searchCount').textContent=msg('entries',{n});
 if(!n)results.innerHTML='<p class="empty">'+esc(t('没有找到匹配结果。'))+'</p>';
}
function bind(){
 window.addEventListener('hashchange',nav);
 $$('[data-nav]').forEach(a=>a.addEventListener('click',()=>{if(getView()===a.dataset.nav)nav()}));
 $('#reload').onclick=()=>load(true);
 $('#yearFilter').onchange=renderHome;$('#sortOrder').onchange=renderHome;
 $('#monthMode').onclick=()=>{if(state.mode==='year'){const m=state.month.getMonth();showMonth(state.year,m,$('.mini-month[data-month="'+m+'"]'))}};$('#yearMode').onclick=showYear;
 $('#prevMonth').onclick=()=>{state.month=new Date(state.month.getFullYear(),state.month.getMonth()-1,1);renderMonth()};
 $('#nextMonth').onclick=()=>{state.month=new Date(state.month.getFullYear(),state.month.getMonth()+1,1);renderMonth()};
 $('#prevYear').onclick=()=>{state.year--;renderYear()};$('#nextYear').onclick=()=>{state.year++;renderYear()};
 $('#globalSearch').oninput=renderSearch;$('#searchYear').onchange=renderSearch;$('#searchDate').onchange=renderSearch;
 $('#clearSearch').onclick=()=>{$('#globalSearch').value='';$('#searchYear').value='';$('#searchDate').value='';renderSearch();$('#globalSearch').focus()};
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();location.hash='search';requestAnimationFrame(()=>$('#globalSearch').focus())}
 });
}
async function load(notify=false){
 $('#status').textContent=t('正在读取日记…');
 try{
  const response=await fetch(dataURL+'?v='+Date.now(),{cache:'no-store'});if(!response.ok)throw new Error(String(response.status));
  const json=await response.json();if(!Array.isArray(json.entries))throw new Error('不支持的数据格式');
  const complete=await loadTranslations(true);const note=document.querySelector('.search-language-note');note.hidden=complete;note.textContent=complete?'':t('搜索译文暂不可用');
  state.entries=json.entries.filter(e=>e.id&&e.date&&Array.isArray(e.pages)&&e.pages.length);
  if(state.entries.length){const date=latest()[0].date;state.month=new Date(date+'T12:00:00');state.year=state.month.getFullYear()}
  prepareYears();restoreSearch();renderHome();renderSearch();renderCalendar();nav();
  if(!notify){const q=new URLSearchParams(location.search);const cal=q.get('cal');if(getView()==='calendar'&&/^\d{4}(-\d{2})?$/.test(cal||'')){const y=Number(cal.slice(0,4));state.year=y;if(cal.length===7){const m=Number(cal.slice(5,7))-1;if(m>=0&&m<12){state.month=new Date(y,m,1);switchCalendar('month')}else switchCalendar('year')}else switchCalendar('year')}
  if(getView()==='home'&&q.get('returnHome')==='1'){try{const v=JSON.parse(sessionStorage.getItem('leaves.home.return')||'{}');if(v.year!==undefined)$('#yearFilter').value=v.year;if(v.sort)$('#sortOrder').value=v.sort;renderHome();window.scrollTo({top:v.scroll||0,behavior:'instant'})}catch{}}
  if(q.has('cal')||q.has('returnHome')){q.delete('cal');q.delete('returnHome');history.replaceState(history.state,'',location.pathname+(q.size?'?'+q.toString():'')+location.hash)} }
  $('#status').textContent=msg('loaded',{n:state.entries.length});
  if(notify)$('#status').textContent=msg('updated',{n:state.entries.length});
 }catch(err){console.error(err);$('#status').textContent=t('读取失败，请检查网络后刷新')}
}

const filterMenus=new Map();
function syncFilters(){for(const menu of filterMenus.values())menu.sync()}
function closeFilters(){for(const menu of filterMenus.values())menu.close()}
function enhanceFilters(){
 for(const id of ['yearFilter','sortOrder','searchYear']){
  const select=document.getElementById(id);if(!select)continue;
  const root=document.createElement('div');root.className='filter-select';
  const trigger=document.createElement('button');trigger.type='button';trigger.id=id+'Button';trigger.className='filter-trigger';trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',id+'Menu');
  trigger.innerHTML='<span class="filter-label"></span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>';
  const menu=document.createElement('div');menu.id=id+'Menu';menu.className='filter-menu language-menu';menu.hidden=true;menu.setAttribute('role','menu');menu.setAttribute('aria-labelledby',trigger.id);
  select.after(root);root.append(trigger,menu);select.hidden=true;select.tabIndex=-1;
  let signature='';
  function sync(){
   const options=[...select.options],selected=select.selectedOptions[0];
   trigger.querySelector('.filter-label').textContent=selected?.textContent||'';
   trigger.setAttribute('aria-label',select.getAttribute('aria-label')+': '+(selected?.textContent||''));
   const next=JSON.stringify(options.map(o=>[o.value,o.textContent,o.disabled]));
   if(next!==signature){signature=next;menu.replaceChildren();for(const opt of options){
    const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitemradio');b.dataset.value=opt.value;b.disabled=opt.disabled;b.append(document.createTextNode(opt.textContent));const check=document.createElement('span');check.textContent='✓';check.setAttribute('aria-hidden','true');b.append(check);
    b.onclick=()=>{select.value=opt.value;close(true);sync();select.dispatchEvent(new Event('change',{bubbles:true}))};menu.append(b);
   }}
   for(const b of menu.querySelectorAll('button'))b.setAttribute('aria-checked',String(b.dataset.value===select.value));
  }
  function close(focus=false){menu.hidden=true;root.classList.remove('menu-open');trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus({preventScroll:true})}
  function open(){closeFilters();sync();menu.hidden=false;root.classList.add('menu-open');trigger.setAttribute('aria-expanded','true');(menu.querySelector('[aria-checked="true"]:not(:disabled)')||menu.querySelector('button:not(:disabled)'))?.focus({preventScroll:true})}
  trigger.onclick=()=>menu.hidden?open():close(true);
  trigger.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open()}});
  menu.addEventListener('keydown',e=>{const opts=[...menu.querySelectorAll('button:not(:disabled)')];let i=opts.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close(true)}else if(e.key==='Tab'){close(true)}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&opts.length){e.preventDefault();i=e.key==='Home'?0:e.key==='End'?opts.length-1:(i+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length;opts[i].focus()}});
  root.addEventListener('focusout',e=>{if(e.relatedTarget&&!root.contains(e.relatedTarget))close()});
  select.addEventListener('change',sync);
  filterMenus.set(id,{sync,close});sync();
 }
 document.addEventListener('pointerdown',e=>{for(const [id,menu] of filterMenus)if(!e.target.closest('#'+id+'Button,#'+id+'Menu'))menu.close()});
}

localizeStatic();enhanceFilters();bind();load();
