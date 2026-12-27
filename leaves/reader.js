import {lang,t,msg,formatDate,linkLang,localizeStatic,loadTranslations,displayEntry} from './i18n.js?v=20';
// Leaves v16: paragraph focus, continuous cover flow and frameless scan viewer.
const $=(selector,root=document)=>root.querySelector(selector);
const dataURL='../journal-data/index.json',imageBase='../journal-images/';
const storageKey='leaves.corrections.v1';
const state={entries:[],pages:[],index:0,zoom:1,corrections:{},editingId:null,from:'archive'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=formatDate;
const countWords=text=>String(text||'').match(/[\p{Script=Han}]|[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)?.length||0;
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),3000)}
function readLocal(){try{const data=JSON.parse(localStorage.getItem(storageKey)||'{}');return data&&typeof data==='object'&&!Array.isArray(data)?data:{}}catch{return {}}}
function saveLocal(){try{localStorage.setItem(storageKey,JSON.stringify(state.corrections));return true}catch{return false}}
function applyLocal(){
 let reconciled=false;
 for(const e of state.entries){const c=state.corrections[e.id];if(!c)continue;
  const same=typeof c.title==='string'&&c.title===e.title&&typeof c.text==='string'&&c.text===e.text&&
    Array.isArray(c.people)&&JSON.stringify(c.people)===JSON.stringify(e.people||[]);
  if(same){delete state.corrections[e.id];reconciled=true;continue}
  if(typeof c.title==='string')e.title=c.title;
  if(typeof c.text==='string')e.text=c.text;
  if(Array.isArray(c.people))e.people=c.people;
 }
 if(reconciled)saveLocal();
}
function buildPages(){
 state.pages=[...state.entries].sort((a,b)=>a.date.localeCompare(b.date)).map(e=>({file:e.pages[0],files:[...e.pages],date:e.date,entries:[e]}));
}
function current(){return state.pages[state.index]}
function formatPageDate(page){
 const dates=[...new Set(page.entries.map(e=>e.date))].sort();
 if(dates.length===1)return fmt(dates[0]);
 return lang==='zh'?dates.map(d=>d.slice(5)).join('、')+' · '+dates[0].slice(0,4)+'年':dates.map(fmt).join(' · ');
}
function setZoom(n,center=true){
 state.zoom=Math.max(1,Math.min(4,Math.round(n*10)/10));
 const frame=$('#scanFrame'),sheet=$('#scanSheet'),photos=[...sheet.querySelectorAll('img')];
 $('#zoomValue').textContent=Math.round(state.zoom*100)+'%';
 $('#zoomOut').disabled=state.zoom<=1;$('#zoomIn').disabled=state.zoom>=4;
 if(!photos.length)return;
 const ratios=photos.map(p=>p.naturalWidth&&p.naturalHeight?p.naturalWidth/p.naturalHeight:.72);
 const gap=8,pad=18,space=Math.max(50,frame.clientWidth-pad*2-gap*(photos.length-1));
 const height=Math.min(Math.max(50,frame.clientHeight-pad*2),space/ratios.reduce((x,y)=>x+y,0))*state.zoom;
 let total=gap*(photos.length-1);
 photos.forEach((p,i)=>{const width=Math.round(height*ratios[i]);p.style.width=width+'px';p.style.height=Math.round(height)+'px';total+=width});
 sheet.style.width=Math.max(frame.clientWidth,total+pad*2)+'px';
 sheet.style.height=Math.max(frame.clientHeight,height+pad*2)+'px';
 frame.classList.toggle('zoomed',state.zoom>1);
 if(center){frame.scrollLeft=Math.max(0,(frame.scrollWidth-frame.clientWidth)/2);frame.scrollTop=Math.max(0,(frame.scrollHeight-frame.clientHeight)/2)}
}
const flowNodes=new Map();
let suppressClick=0,scanOrigins=[],scanToken=0,viewerDragUntil=0;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function morph(photo,origin,reverse=false){
 const a=origin,b=photo.getBoundingClientRect();
 if(!a?.width||!b.width)return null;
 const shift='translate('+((a.left+a.width/2)-(b.left+b.width/2))+'px,'+((a.top+a.height/2)-(b.top+b.height/2))+'px) scale('+a.width/b.width+','+a.height/b.height+')';
 const small={transform:shift,opacity:.55},large={transform:'none',opacity:1};
 return photo.animate(reverse?[large,small]:[small,large],{duration:reverse?270:420,easing:'cubic-bezier(.2,.8,.2,1)',fill:reverse?'forwards':'none'});
}
function openScan(card){
 const dialog=$('#scanDialog'),sheet=$('#scanSheet'),token=++scanToken;
 if(dialog.open)return;
 scanOrigins=[...card.querySelectorAll('img')];const rects=scanOrigins.map(p=>p.getBoundingClientRect());
 sheet.replaceChildren();state.zoom=1;viewerDragUntil=0;
 const ready=scanOrigins.map((origin,i)=>{
  const p=document.createElement('img');p.alt=origin.alt;p.draggable=false;p.style.visibility='hidden';
  const loaded=new Promise(resolve=>{p.onload=resolve;p.onerror=resolve});p.src=origin.dataset.original||origin.src;sheet.append(p);
  return p.complete?Promise.resolve():loaded;
 });
 dialog.showModal();$('#closeScan').focus({preventScroll:true});setZoom(1);
 Promise.all(ready).then(()=>{if(token!==scanToken||!dialog.open)return;setZoom(1);[...sheet.querySelectorAll('img')].forEach((p,i)=>{p.style.visibility='visible';if(!reduced())morph(p,rects[i]);if(!p.naturalWidth)toast(t('日记加载失败'))})});
}
function closeScan(){
 const dialog=$('#scanDialog'),sheet=$('#scanSheet');if(!dialog.open||dialog.dataset.closing)return;
 ++scanToken;dialog.dataset.closing='1';
 const finish=()=>{dialog.close();dialog.classList.remove('closing');delete dialog.dataset.closing;scanOrigins=[];sheet.replaceChildren()};
 if(reduced()){finish();return}
 dialog.classList.add('closing');
 const animations=[...sheet.querySelectorAll('img')].map((p,i)=>state.zoom===1&&scanOrigins[i]?.isConnected?morph(p,scanOrigins[i].getBoundingClientRect(),true):null).filter(Boolean);
 if(!animations.length)animations.push(sheet.animate([{opacity:1},{opacity:0,transform:'scale(.97)'}],{duration:220,easing:'ease-out'}));
 Promise.allSettled(animations.map(a=>a.finished)).then(()=>{finish();animations.forEach(a=>a.cancel())});
}
let dragOffset=0,flowDragging=false;
function renderFlow(offset=0,dragging=false){
 const track=$('#flowTrack'),stage=$('#flowStage'),n=state.pages.length,i=state.index;if(!n)return;
 const W=stage.clientWidth,H=stage.clientHeight,base=Math.max(46,Math.min(H*.73,W*.25)),gap=3;
 const widths=j=>j===n?Math.min(W*.48,base*1.55):Math.min(W*.68,state.pages[j].files.length*base+Math.max(0,state.pages[j].files.length-1)*gap);
 const spacing=(left,right)=>Math.max(24,(widths(left)+widths(right))*.32);
 const position=j=>{let x=0;if(j>i)for(let k=i;k<j;k++)x+=spacing(k,k+1);else for(let k=i;k>j;k--)x-=spacing(k-1,k);return x+offset};
 const unit=offset>0?(i>0?spacing(i-1,i):base):(i<n-1?spacing(i,i+1):base);
 const fraction=-offset/Math.max(1,unit);
 const keep=new Set();track.classList.toggle('dragging',dragging);
 for(let j=Math.max(0,i-4);j<=Math.min(n,i+4);j++){
  keep.add(j);let card=flowNodes.get(j);
  if(!card){card=document.createElement('div');card.className='flow-card';card.dataset.index=j;
   if(j===n){card.classList.add('flow-end');card.textContent='To be continued…';}
   else{for(const [k,file] of state.pages[j].files.entries()){
    const button=document.createElement('button');button.type='button';button.className='flow-paper';button.setAttribute('aria-label',t('浏览原稿')+' '+(k+1));
    const img=document.createElement('img');img.dataset.original=imageBase+file;img.decoding='async';img.fetchPriority=j===i?'high':'low';img.onerror=()=>{img.onerror=null;img.src=img.dataset.original};img.src='../journal-previews/'+encodeURIComponent(file.replace(/\.[^.]+$/,'.webp'));img.alt=fmt(state.pages[j].date)+' · '+(k+1);img.draggable=false;button.append(img);card.append(button);
    button.onclick=e=>{if(Date.now()<suppressClick)return;if(j===state.index){e.stopPropagation();openScan(card)}};
   }card.onclick=()=>{if(Date.now()>=suppressClick&&j!==state.index)goPage(j-state.index)};}
   flowNodes.set(j,card);track.append(card);
  }
  const d=j-i-fraction,dist=Math.abs(d),angle=-Math.sign(d)*Math.min(dist,1)*54;
  card.style.width=widths(j)+'px';card.style.transform='translate(-50%,-50%) translate3d('+position(j)+'px,0,'+(-Math.min(dist,4)*65)+'px) rotateY('+angle+'deg) scale('+(1-Math.min(dist,1)*.08)+')';
  card.style.zIndex=String(100-Math.round(dist*10));card.style.opacity=String(Math.max(0,1-dist*.17));card.classList.toggle('focused',j===i);
  card.querySelectorAll('button').forEach(b=>b.tabIndex=j===i?0:-1);
  card.setAttribute('aria-hidden',String(j!==i));
 }
 for(const [j,card] of flowNodes)if(!keep.has(j)){card.remove();flowNodes.delete(j)}
}
let focusFrame=0;
function updateFocus(){
 focusFrame=0;const wrap=$('#entryTranscripts');if(state.editingId)return;
 const bounds=wrap.getBoundingClientRect(),center=bounds.top+bounds.height*.5;
 const paras=[...wrap.querySelectorAll('.lyric-paragraph')];let nearest=null,best=Infinity;
 for(const p of paras){const r=p.getBoundingClientRect();const dist=Math.abs((r.top+r.bottom)/2-center);if(dist<best){best=dist;nearest=p}}
 for(const p of paras){const r=p.getBoundingClientRect(),d=Math.abs((r.top+r.bottom)/2-center);const ratio=Math.min(1,d/Math.max(1,bounds.height*.65));p.classList.toggle('is-focus',p===nearest);p.style.setProperty('--paragraph-opacity',p===nearest?'1':String(Math.max(.23,.75-ratio*.52)));}
}
function queueFocus(){if(!focusFrame)focusFrame=requestAnimationFrame(updateFocus)}
function layoutParagraphs(){
 const wrap=$('#entryTranscripts'),paras=wrap.querySelectorAll('.lyric-paragraph');if(!paras.length)return;
 const first=paras[0],last=paras[paras.length-1],h=wrap.clientHeight;
 const top=Math.max(20,(h-first.offsetHeight)/2),bottom=Math.max(26,(h-last.offsetHeight)/2);
 wrap.style.setProperty('--reading-start',top+'px');wrap.style.setProperty('--reading-end',bottom+'px');queueFocus();
}
function render(){
 const page=current();if(!page)return;
 $('#pageCounter').textContent=(state.index+1)+' / '+state.pages.length;
 $('#scanDate').textContent=formatPageDate(page);
 $('#scanWordCount').textContent=page.files.length+' '+t('原稿');
 $('#paginationDate').textContent=state.index===state.pages.length-1?'To be continued…':formatPageDate(page);
 $('#prevPage').disabled=state.index===0;$('#nextPage').disabled=state.index===state.pages.length-1;
 renderTranscript();renderFlow();
}
function renderTranscript(){
 const page=current();if(!page)return;
 const wrap=$('#entryTranscripts'),heading=$('#entryHeading');wrap.replaceChildren();heading.replaceChildren();wrap.classList.toggle('editing',!!state.editingId);$('#exportCorrections').closest('.correction-footer').hidden=!state.editingId;wrap.scrollTop=0;
 const entries=[...page.entries].sort((a,b)=>a.date.localeCompare(b.date));
 for(const entry of entries){
  const section=document.createElement('article');section.className='transcript-entry';section.id='entry-'+entry.id;
  if(state.editingId===entry.id){
   const form=document.createElement('form');form.className='edit-form';
   const title=document.createElement('h2');title.textContent=t('校对')+' · '+fmt(entry.date);heading.append(title);
   const fields=[
    ['标题','title',entry.title,'input'],
    ['出现的人（以逗号分隔）','people',(entry.people||[]).join('、'),'input'],
    ['转录文字','text',entry.text,'textarea']
   ];
   const refs={};
   for(const [label,key,value,type] of fields){
    const item=document.createElement('label');item.textContent=t(label);
    const control=document.createElement(type);control.value=value;control.name=key;control.required=key!=='people';
    if(type==='textarea')control.rows=14;if(key==='title')control.maxLength=120;
    item.append(control);form.append(item);refs[key]=control;
   }
   const note=document.createElement('p');note.className='local-hint';
   note.textContent=t('修改先保存在这台设备。导出 JSON 后发给 ChatGPT，或放入桌面\\1 文件夹，让我同步到 GitHub。');form.append(note);
   const actions=document.createElement('div');actions.className='edit-actions';
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent=t('取消');
   cancel.onclick=()=>{state.editingId=null;renderTranscript()};
   const save=document.createElement('button');save.type='submit';save.className='save-local';save.textContent=t('保存校对');
   actions.append(cancel,save);form.append(actions);
   form.addEventListener('submit',e=>saveCorrection(e,entry,refs));
   section.append(form);
  }else{
   const shown=displayEntry(entry);
   const top=document.createElement('div');top.className='entry-topline';
   const time=document.createElement('time');time.textContent=fmt(entry.date)+' · '+msg('words',{n:countWords(shown.text)});top.append(time);
   const edit=document.createElement('button');edit.className='edit-entry';edit.type='button';edit.textContent=t('修改文字 ✎');
   edit.onclick=()=>{state.editingId=entry.id;renderTranscript();const form=$('#entry-'+entry.id+' form');if(form)form.querySelector('textarea').focus({preventScroll:true})};
   top.append(edit);heading.append(top);
   const title=document.createElement('h2');title.textContent=shown.title;heading.append(title);
   if(shown.translationNote){const note=document.createElement('p');note.className='review-note';note.textContent=shown.translationNote;section.append(note)}
   const copy=document.createElement('div');copy.className='transcript-copy';
   const paragraphs=(shown.text||t('（暂无转录文字）')).split(/\n\s*\n/);
   for(const value of paragraphs){const para=document.createElement('p');para.className='lyric-paragraph';para.textContent=value;copy.append(para)}
   section.append(copy);
   if(entry.incomplete){const note=document.createElement('p');note.className='review-note';note.textContent=t('原稿未完，待补下一页。');section.append(note)}
   if((entry.people||[]).length){const ppl=document.createElement('p');ppl.className='people-note';ppl.textContent=t('人物：')+entry.people.join(lang==='zh'?'、':', ');section.append(ppl)}
   if(entry.review&&!state.corrections[entry.id]){const note=document.createElement('p');note.className='review-note';note.textContent=t('部分手写内容尚待人工校对，请以下方原稿为准。');section.append(note)}
   if(state.corrections[entry.id]){const note=document.createElement('p');note.className='review-note';note.textContent=t('✓ 此设备已人工校对；可导出后同步其他设备。');section.append(note)}
  }
  wrap.append(section);
 }
 const count=Object.keys(state.corrections).length;
 $('#localStatus').textContent=count?msg('local',{n:count}):'';
 if(!state.editingId){layoutParagraphs();requestAnimationFrame(layoutParagraphs)}
}
function saveCorrection(event,entry,fields){
 event.preventDefault();
 const title=fields.title.value.trim(),text=fields.text.value.trim();
 if(!title||!text){toast(t('标题和文字不能为空'));return}
 const people=[...new Set(fields.people.value.split(/[、,，\n]/).map(x=>x.trim()).filter(Boolean))];
 const previous=state.corrections[entry.id];
 state.corrections[entry.id]={title,text,people,editedAt:new Date().toISOString()};
 if(!saveLocal()){
  if(previous)state.corrections[entry.id]=previous;else delete state.corrections[entry.id];
  toast(t('本机保存失败，请复制校对内容'));return;
 }
 entry.title=title;entry.text=text;entry.people=people;
 state.editingId=null;renderTranscript();
 toast(t('已保存到此设备；导出校对文件可跨设备同步'));
}
function payload(){return {version:1,source:'leaves-manual-corrections',exportedAt:new Date().toISOString(),entries:Object.entries(state.corrections).map(([id,values])=>({id,...values}))}}
function exportCorrections(){
 const data=payload();
 const form=$('.edit-form');if(state.editingId&&form){if(!form.reportValidity())return;const entry=current().entries[0],f=new FormData(form),title=String(f.get('title')).trim(),text=String(f.get('text')).trim(),people=[...new Set(String(f.get('people')).split(/[、,，\n]/).map(x=>x.trim()).filter(Boolean))];if(!title||!text){toast(t('标题和文字不能为空'));return}if(title!==entry.title||text!==entry.text||JSON.stringify(people)!==JSON.stringify(entry.people||[])){data.entries=data.entries.filter(e=>e.id!==entry.id);data.entries.push({id:entry.id,title,text,people,editedAt:new Date().toISOString()})}}
 if(!data.entries.length){toast(t('暂无需要导出的校对'));return}
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='leaves-corrections-'+new Date().toISOString().slice(0,10)+'.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1200);toast(t('校对文件已导出'));
}
async function copyCorrections(){
 const data=payload();if(!data.entries.length){toast(t('暂无需要复制的校对'));return}
 try{await navigator.clipboard.writeText(JSON.stringify(data,null,2));toast(t('已复制校对内容'))}catch{toast(t('复制失败，请点击导出校对'))}
}
function goPage(step){
 const i=state.index+step;if(i<0||i>=state.pages.length)return;
 if(state.editingId&&window.confirm(t('当前校对尚未保存，确定翻页吗？'))===false)return;
 state.index=i;state.editingId=null;
 const params=new URLSearchParams(location.search);params.delete('page');params.set('entry',state.pages[i].entries[0].id);
 history.replaceState({page:i},'',location.pathname+'?'+params.toString());
 render();
 $('#entryTranscripts').scrollTop=0;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('#entryTranscripts').animate([{opacity:.2,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
}
function bind(){
 $('#prevPage').onclick=()=>goPage(-1);$('#nextPage').onclick=()=>goPage(1);
 $('#zoomIn').onclick=()=>setZoom(state.zoom+.25);$('#zoomOut').onclick=()=>setZoom(state.zoom-.25);
 $('#scanSheet').addEventListener('dblclick',e=>{if(e.target.matches('img'))setZoom(state.zoom===1?2:1)});$('#closeScan').onclick=closeScan;$('#scanDialog').addEventListener('cancel',e=>{e.preventDefault();closeScan()});
 $('#exportCorrections').onclick=exportCorrections;

 document.addEventListener('keydown',e=>{
  if($('#scanDialog').open||e.target.matches('input,textarea,[contenteditable]'))return;
  if(e.key==='ArrowLeft'){e.preventDefault();goPage(-1)}
  if(e.key==='ArrowRight'){e.preventDefault();goPage(1)}
  if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();toast(t('请在文字区域点击「修改文字」保存校对'))}
 });
 const stage=$('#flowStage'),wrap=$('#entryTranscripts'),frame=$('#scanFrame');
 wrap.addEventListener('scroll',queueFocus,{passive:true});
 new ResizeObserver(()=>layoutParagraphs()).observe(wrap);
 let start=null;
 stage.addEventListener('pointerdown',e=>{if(e.button!==0||!state.pages.length)return;start={x:e.clientX,y:e.clientY,id:e.pointerId,t:performance.now()};dragOffset=0;flowDragging=false});
 stage.addEventListener('pointermove',e=>{if(!start||e.pointerId!==start.id)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(!flowDragging){if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy))return;flowDragging=true;stage.setPointerCapture(e.pointerId)}e.preventDefault();const edge=(state.index===0&&dx>0)||(state.index===state.pages.length-1&&dx<0);dragOffset=Math.max(-stage.clientWidth*.65,Math.min(stage.clientWidth*.65,dx*(edge?.25:1)));renderFlow(dragOffset,true)});
 function endDrag(e,cancel=false){if(!start)return;const dx=e.clientX-start.x,elapsed=performance.now()-start.t,wasDragging=flowDragging;start=null;flowDragging=false;if(wasDragging){suppressClick=Date.now()+300;if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);const step=!cancel&&(Math.abs(dx)>35||(Math.abs(dx)>15&&elapsed<180))?(dx<0?1:-1):0;dragOffset=0;if(step)goPage(step);renderFlow()}}
 stage.addEventListener('pointerup',e=>endDrag(e));stage.addEventListener('pointercancel',e=>endDrag(e,true));stage.addEventListener('lostpointercapture',e=>{if(start)endDrag(e,true)});
 let outsideStart=null;
 const dialog=$('#scanDialog');
 dialog.addEventListener('pointerdown',e=>{outsideStart={x:e.clientX,y:e.clientY,outside:!e.target.closest('img,.dialog-toolbar button,.scan-zoom')}});
 dialog.addEventListener('click',e=>{if(outsideStart?.outside&&Date.now()>viewerDragUntil&&Math.hypot(e.clientX-outsideStart.x,e.clientY-outsideStart.y)<9&&!e.target.closest('img,.dialog-toolbar button,.scan-zoom'))closeScan();outsideStart=null});
 let pan=null;frame.addEventListener('pointerdown',e=>{if(state.zoom<=1||e.pointerType!=='mouse'||e.button!==0)return;pan={x:e.clientX,y:e.clientY,l:frame.scrollLeft,t:frame.scrollTop,id:e.pointerId};frame.setPointerCapture(e.pointerId);frame.classList.add('panning')});
 frame.addEventListener('pointermove',e=>{if(!pan||e.pointerId!==pan.id)return;if(Math.hypot(e.clientX-pan.x,e.clientY-pan.y)>6)viewerDragUntil=Date.now()+450;frame.scrollLeft=pan.l+pan.x-e.clientX;frame.scrollTop=pan.t+pan.y-e.clientY});
 const stopPan=()=>{pan=null;frame.classList.remove('panning')};frame.addEventListener('pointerup',stopPan);frame.addEventListener('pointercancel',stopPan);frame.addEventListener('lostpointercapture',stopPan);
 window.addEventListener('resize',()=>{renderFlow();layoutParagraphs();if($('#scanDialog').open)setZoom(state.zoom,false)});


}
async function load(){
 const query=new URLSearchParams(location.search);
 state.from=['home','search','calendar'].includes(query.get('from'))?query.get('from'):'home';
 const backParams=new URLSearchParams();if(state.from==='calendar'&&/^\d{4}(-\d{2})?$/.test(query.get('cal')||''))backParams.set('cal',query.get('cal'));if(state.from==='home'&&query.get('returnHome')==='1')backParams.set('returnHome','1');
 $('#backLink').href=linkLang('./'+(backParams.size?'?'+backParams.toString():'')+'#'+state.from);
 $('#backLink').querySelector('span').textContent=t(state.from==='calendar'?'返回日历':state.from==='search'?'返回搜索':'返回首页');
 try{
  const [response]=await Promise.all([fetch(dataURL+'?v=20',{cache:'default'}),loadTranslations()]);if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();if(!Array.isArray(data.entries))throw new Error('数据格式不正确');
  state.entries=data.entries.filter(e=>e.id&&e.date&&Array.isArray(e.pages)&&e.pages.length);
  state.corrections=readLocal();applyLocal();buildPages();
  if(!state.pages.length)throw new Error('尚未保存扫描页');
  const selectedPage=query.get('page'),selectedEntry=query.get('entry');
  let pos=selectedEntry?state.pages.findIndex(p=>p.entries.some(e=>e.id===selectedEntry)):-1;
  if(pos<0&&selectedPage)pos=state.pages.findIndex(p=>p.files.includes(selectedPage));
  state.index=pos<0?state.pages.length-1:pos;
  render();

 }catch(err){
  console.error(err);$('#pageCounter').textContent=t('读取失败');$('#entryTranscripts').innerHTML='<p class="empty">'+esc(t('暂时无法加载日记，请检查网络后刷新。'))+'</p>';toast(t('日记加载失败'));
 }
}
localizeStatic();bind();load();
