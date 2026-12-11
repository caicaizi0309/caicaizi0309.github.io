(()=>{
const $=s=>document.querySelector(s),notes=window.NOTEBOOK;let active=null,observer=null,timer=null;
const read=(k,f)=>{try{return localStorage.getItem(k)||f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
$('#papers').innerHTML=notes.map(n=>`<a href="#${n.id}" data-paper="${n.id}">${n.short}<small>${n.category}</small></a>`).join('');
document.querySelector('.sidebar-label span').textContent=notes.length;
function route(){
 const [requested,section]=location.hash.slice(1).split('/');const note=notes.find(n=>n.id===requested)||notes[0];
 if(active!==note.id){active=note.id;save('notebook-paper',active);document.title=note.short+' · notebook';$('#breadcrumb').textContent=note.category;
 $('#reader').innerHTML=`<article><header class="paper-header"><h1>${note.title}</h1><p class="original-title">${note.original}</p><p class="meta">${note.meta}</p>${note.doi?`<a class="source-link" href="https://doi.org/${note.doi}" target="_blank" rel="noopener">论文 DOI · ${note.doi}</a>`:''}<p class="notice">${note.doi?`${note.sections.length} 节笔记 · 原图可点击放大 · 章节下方标注原文位置`:`${note.sections.length} 节基础课 · 教学算例 · 可高亮和批注`}</p></header>${note.sections.map(s=>`<section class="note-section" id="${note.id}-${s.id}"><h2>${s.title}</h2><div class="source">${s.source}</div>${s.html}</section>`).join('')}<div class="paper-end">本篇结束 · <a href="#${notes.find(n=>n.id!==note.id).id}">阅读另一篇笔记</a></div></article>`;
 $('#chapters').innerHTML=note.sections.map(s=>`<a href="#${note.id}/${s.id}" data-section="${note.id}-${s.id}">${s.title}</a>`).join('');
 document.querySelectorAll('[data-paper]').forEach(a=>{const yes=a.dataset.paper===active;a.classList.toggle('active',yes);yes?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
 observer?.disconnect();observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){document.querySelectorAll('[data-section]').forEach(a=>a.classList.toggle('active',a.dataset.section===e.target.id));save('notebook-section-'+active,e.target.id.slice(active.length+1));}},{rootMargin:'-70px 0px -65% 0px',threshold:0});document.querySelectorAll('.note-section').forEach(s=>observer.observe(s));
 window.scrollTo({top:0,behavior:'instant'});
 }
 if(section){const el=document.getElementById(note.id+'-'+section);el?.scrollIntoView({behavior:'instant',block:'start'});}
 $('#sidebar').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');updateProgress();
}
function updateProgress(){const max=document.documentElement.scrollHeight-innerHeight;$('#progress').style.width=(max>0?Math.min(100,scrollY/max*100):0)+'%'}
addEventListener('hashchange',route);addEventListener('scroll',updateProgress,{passive:true});addEventListener('resize',updateProgress);
$('#menu').onclick=()=>{const open=$('#sidebar').classList.toggle('open');$('#menu').setAttribute('aria-expanded',String(open));};
$('#font').onclick=()=>{const large=document.body.classList.toggle('large-type');$('#font').setAttribute('aria-pressed',String(large));save('notebook-large',large?'yes':'no')};
if(read('notebook-large','no')==='yes'){$('body').classList.add('large-type');$('#font').setAttribute('aria-pressed','true')}
$('#print').onclick=()=>window.print();
$('#reader').addEventListener('click',e=>{const a=e.target.closest('figure>a');if(!a)return;e.preventDefault();$('#large-image').src=a.href;$('#large-image').alt=a.querySelector('img').alt;$('#image-title').textContent=a.closest('figure').querySelector('figcaption b').textContent;$('#image-original').href=a.href;$('#image-dialog').showModal()});
$('#close-image').onclick=()=>$('#image-dialog').close();$('#image-dialog').addEventListener('click',e=>{if(e.target===$('#image-dialog'))$('#image-dialog').close()});
$('#search').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{const q=$('#search').value.trim().toLowerCase(),out=$('#search-results');if(!q){out.hidden=true;return}const matches=[];for(const n of notes)for(const s of n.sections){const d=document.createElement('div');d.innerHTML=s.html;const content=d.textContent;if((n.title+s.title+content).toLowerCase().includes(q)){const i=Math.max(0,content.toLowerCase().indexOf(q));matches.push({n,s,snippet:content.slice(Math.max(0,i-30),i+100)});}}out.innerHTML=matches.length?matches.map(({n,s,snippet})=>`<a href="#${n.id}/${s.id}">${escape(s.title)}<small>${escape(n.short)} · ${escape(snippet)}…</small></a>`).join(''):'<p>没有找到相关内容。</p>';out.hidden=false},120)});
$('#search-results').addEventListener('click',e=>{if(e.target.closest('a')){$('#search-results').hidden=true;$('#search').value=''}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#search-results').hidden=true;$('#sidebar').classList.remove('open');$('#menu').setAttribute('aria-expanded','false')}});
document.addEventListener('click',e=>{if(!e.target.closest('.search,.search-results'))$('#search-results').hidden=true});
if(!location.hash){const id=read('notebook-paper','piml');const n=notes.find(n=>n.id===id)||notes[0];const section=read('notebook-section-'+n.id,'');history.replaceState(null,'','#'+n.id+(section?'/'+section:''));}route();
})();
