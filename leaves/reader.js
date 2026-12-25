import {lang,t,msg,formatDate,linkLang,localizeStatic,loadTranslations,displayEntry} from './i18n.js?v=15';
// Leaves v6: one uploaded scan = one reading page. Local-only proofreading.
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
 state.zoom=Math.max(1,Math.min(3,Math.round(n*10)/10));
 const img=$('#scanImage'),frame=$('#scanFrame'),sheet=$('#scanSheet');
 const w=img.naturalWidth,h=img.naturalHeight;
 $('#zoomValue').textContent=Math.round(state.zoom*100)+'%';
 if(!w||!h)return;
 const availableWidth=Math.max(100,frame.clientWidth-36),availableHeight=Math.max(100,frame.clientHeight-36);
 const scale=Math.min(availableWidth/w,availableHeight/h);
 const newW=Math.max(1,Math.round(w*scale*state.zoom)),newH=Math.max(1,Math.round(h*scale*state.zoom));
 img.style.width=newW+'px';img.style.height=newH+'px';img.style.maxWidth='none';img.style.maxHeight='none';
 sheet.style.width=Math.max(frame.clientWidth,newW+36)+'px';
 sheet.style.height=Math.max(frame.clientHeight,newH+36)+'px';
 if(center){frame.scrollLeft=Math.max(0,(frame.scrollWidth-frame.clientWidth)/2);frame.scrollTop=Math.max(0,(frame.scrollHeight-frame.clientHeight)/2)}
}
const flowNodes=new Map();
let suppressClick=0;
function openScan(file){
 const photo=$('#scanImage');photo.onload=()=>setZoom(1);photo.src=imageBase+file;$('#scanDialog').showModal();state.zoom=1;requestAnimationFrame(()=>setZoom(1));
}
function renderFlow(){
 const track=$('#flowTrack'),n=state.pages.length,i=state.index;
 const keep=new Set();for(let j=Math.max(0,i-2);j<=Math.min(n,i+2);j++){
  keep.add(j);let card=flowNodes.get(j);
  if(!card){card=document.createElement('div');card.className='flow-card';card.dataset.index=j;
   if(j===n){card.classList.add('flow-end');card.textContent='To be continued…';}
   else{for(const [k,file] of state.pages[j].files.entries()){
    const button=document.createElement('button');button.type='button';button.className='flow-paper';button.setAttribute('aria-label',t('浏览原稿')+' '+(k+1));
    const img=document.createElement('img');img.src=imageBase+file;img.alt=fmt(state.pages[j].date)+' · '+(k+1);img.draggable=false;button.append(img);card.append(button);
    button.onclick=e=>{if(Date.now()<suppressClick)return;if(j===state.index){e.stopPropagation();openScan(file)}};
   }card.onclick=()=>{if(Date.now()>=suppressClick&&j!==state.index)goPage(j-state.index)};}
   flowNodes.set(j,card);track.append(card);
  }
  const d=j-i,dist=Math.abs(d),shift=Math.min($('#flowStage').clientWidth*.34,330);
  card.style.transform='translate(-50%,-50%) translate3d('+(d*shift)+'px,0,'+(-dist*90)+'px) rotateY('+(-Math.sign(d)*48)+'deg) scale('+(dist?0.84:1)+')';
  card.style.zIndex=String(10-dist);card.style.opacity=dist>1?'.44':dist?'.77':'1';card.classList.toggle('focused',d===0);
  card.querySelectorAll('button').forEach(b=>b.tabIndex=d===0?0:-1);
  card.setAttribute('aria-hidden',String(d!==0));
 }
 for(const [j,card] of flowNodes)if(!keep.has(j)){card.remove();flowNodes.delete(j)}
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
 const wrap=$('#entryTranscripts');wrap.replaceChildren();
 const entries=[...page.entries].sort((a,b)=>a.date.localeCompare(b.date));
 for(const entry of entries){
  const section=document.createElement('article');section.className='transcript-entry';section.id='entry-'+entry.id;
  if(state.editingId===entry.id){
   const form=document.createElement('form');form.className='edit-form';
   const title=document.createElement('h2');title.textContent=t('校对')+' · '+fmt(entry.date);form.append(title);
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
   top.append(edit);section.append(top);
   const title=document.createElement('h2');title.textContent=shown.title;section.append(title);
   if(shown.translationNote){const note=document.createElement('p');note.className='review-note';note.textContent=shown.translationNote;section.append(note)}
   const para=document.createElement('p');para.className='transcript-copy';para.textContent=shown.text||t('（暂无转录文字）');section.append(para);
   if(entry.incomplete){const note=document.createElement('p');note.className='review-note';note.textContent=t('原稿未完，待补下一页。');section.append(note)}
   if((entry.people||[]).length){const ppl=document.createElement('p');ppl.className='people-note';ppl.textContent=t('人物：')+entry.people.join(lang==='zh'?'、':', ');section.append(ppl)}
   if(entry.review&&!state.corrections[entry.id]){const note=document.createElement('p');note.className='review-note';note.textContent=t('部分手写内容尚待人工校对，请以下方原稿为准。');section.append(note)}
   if(state.corrections[entry.id]){const note=document.createElement('p');note.className='review-note';note.textContent=t('✓ 此设备已人工校对；可导出后同步其他设备。');section.append(note)}
  }
  wrap.append(section);
 }
 const count=Object.keys(state.corrections).length;
 $('#localStatus').textContent=count?msg('local',{n:count}):'';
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
 const data=payload();if(!data.entries.length){toast(t('暂无需要导出的校对'));return}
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
 $('#scanImage').ondblclick=()=>setZoom(state.zoom===1?2:1);$('#closeScan').onclick=()=>$('#scanDialog').close();
 $('#exportCorrections').onclick=exportCorrections;

 document.addEventListener('keydown',e=>{
  if($('#scanDialog').open||e.target.matches('input,textarea,[contenteditable]'))return;
  if(e.key==='ArrowLeft'){e.preventDefault();goPage(-1)}
  if(e.key==='ArrowRight'){e.preventDefault();goPage(1)}
  if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();toast(t('请在文字区域点击「修改文字」保存校对'))}
 });
 let start=null;const stage=$('#flowStage');
 stage.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY}});
 stage.addEventListener('pointerup',e=>{if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3){suppressClick=Date.now()+400;goPage(dx<0?1:-1)}});
 stage.addEventListener('pointercancel',()=>start=null);
 window.addEventListener('resize',()=>{renderFlow();if($('#scanDialog').open)setZoom(state.zoom,false)});

}
async function load(){
 const query=new URLSearchParams(location.search);
 state.from=['home','search','calendar'].includes(query.get('from'))?query.get('from'):'home';
 const backParams=new URLSearchParams();if(state.from==='calendar'&&/^\d{4}(-\d{2})?$/.test(query.get('cal')||''))backParams.set('cal',query.get('cal'));if(state.from==='home'&&query.get('returnHome')==='1')backParams.set('returnHome','1');
 $('#backLink').href=linkLang('./'+(backParams.size?'?'+backParams.toString():'')+'#'+state.from);
 $('#backLink').querySelector('span').textContent=t(state.from==='calendar'?'返回日历':state.from==='search'?'返回搜索':'返回首页');
 try{
  const response=await fetch(dataURL+'?v='+Date.now(),{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();if(!Array.isArray(data.entries))throw new Error('数据格式不正确');
  await loadTranslations();
  state.entries=data.entries.filter(e=>e.id&&e.date&&Array.isArray(e.pages)&&e.pages.length);
  state.corrections=readLocal();applyLocal();buildPages();
  if(!state.pages.length)throw new Error('尚未保存扫描页');
  const selectedPage=query.get('page'),selectedEntry=query.get('entry');
  let pos=selectedEntry?state.pages.findIndex(p=>p.entries.some(e=>e.id===selectedEntry)):-1;
  if(pos<0&&selectedPage)pos=state.pages.findIndex(p=>p.files.includes(selectedPage));
  state.index=pos<0?state.pages.length-1:pos;
  render();
  if(selectedEntry&&window.matchMedia('(min-width:851px)').matches){
   const element=document.getElementById('entry-'+selectedEntry);if(element){
    const box=$('#entryTranscripts');box.scrollTop=Math.max(0,element.offsetTop-box.offsetTop);
   }
  }
 }catch(err){
  console.error(err);$('#pageCounter').textContent=t('读取失败');$('#entryTranscripts').innerHTML='<p class="empty">'+esc(t('暂时无法加载日记，请检查网络后刷新。'))+'</p>';toast(t('日记加载失败'));
 }
}
localizeStatic();bind();load();
