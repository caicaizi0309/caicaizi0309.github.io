// Leaves: self-contained localization; journal translations are stored alongside the originals.
const supported=['zh','en','es'];
let saved='zh';
try{saved=localStorage.getItem('leaves.language')||'zh'}catch{}
const requested=new URLSearchParams(location.search).get('lang');
export const lang=supported.includes(requested)?requested:supported.includes(saved)?saved:'zh';
export const locale={zh:'zh-CN',en:'en-US',es:'es-ES'}[lang];
try{localStorage.setItem('leaves.language',lang)}catch{}
const pairs={
'HANDWRITTEN PAGES':['HANDWRITTEN PAGES','PÁGINAS MANUSCRITAS'],
'浏览原稿':['View original','Ver original'],
'关闭原稿':['Close original','Cerrar original'],
'原稿':['original scans','imágenes originales'],
'原稿未完，待补下一页。':['The original continues on a page not yet uploaded.','El original continúa en una página aún no subida.'],
'部分手写内容尚待人工校对，请以下方原稿为准。':['Some handwritten passages still need checking. Please refer to the originals below.','Algunos pasajes aún requieren revisión. Consulta los originales de abajo.'],
'FIND A MEMORY':['FIND A MEMORY','ENCUENTRA UN RECUERDO'],
'寻找回忆':['Find a memory','Buscar un recuerdo'],
'用一个词，找到曾经写下的日子。':['Find a day you once wrote about, with just a word.','Encuentra un día que escribiste con una sola palabra.'],
'年份':['Year','Año'],
'日期':['Date','Fecha'],
'按日期筛选':['Filter by date','Filtrar por fecha'],
'清除筛选':['Clear filters','Borrar filtros'],
'可搜索中文、英文和西班牙语。':['Search in Chinese, English or Spanish.','Busca en chino, inglés o español.'],
'返回搜索':['Back to search','Volver a la búsqueda'],
'中文匹配':['Chinese match','Coincidencia en chino'],
'英文匹配':['English match','Coincidencia en inglés'],
'西语匹配':['Spanish match','Coincidencia en español'],
'搜索译文暂不可用':['Some translations are unavailable for search.','Algunas traducciones no están disponibles para la búsqueda.'],

'Leaves · 日记档案':['Leaves · Journal','Leaves · Diario'],
'HANDWRITTEN DAYS':['HANDWRITTEN DAYS','DÍAS MANUSCRITOS'],
'ALL THE PAGES':['ALL THE PAGES','TODAS LAS PÁGINAS'],
'THE DAYS I WROTE':['THE DAYS I WROTE','LOS DÍAS EN QUE ESCRIBÍ'],
'HANDWRITTEN PAGE':['HANDWRITTEN PAGE','PÁGINA MANUSCRITA'],
'© a handwritten life':['© a handwritten life','© una vida manuscrita'],
'— / — 页':['— / — pages','— / — páginas'],
'Leaves · 手写生活档案':['Leaves · A handwritten life','Leaves · Una vida manuscrita'],
'Leaves · 翻阅手写日记':['Leaves · Read the handwritten journal','Leaves · Leer el diario manuscrito'],
'阅读日记 · Leaves':['Read · Leaves','Lectura · Leaves'],
'主导航':['Main navigation','Navegación principal'],
'移动端导航':['Mobile navigation','Navegación móvil'],
'首页':['Home','Inicio'],
'归档':['Archive','Archivo'],
'时光的目录':['The archive','Archivo del tiempo'],
'日历':['Calendar','Calendario'],
'搜索':['Search','Buscar'],
'搜索日记':['Search the journal','Buscar en el diario'],
'刷新日记':['Refresh entries','Actualizar entradas'],
'关闭搜索':['Close search','Cerrar búsqueda'],
'日期、人物、文字、标题……':['Date, people, words, title…','Fecha, personas, palabras, título…'],
'最近的日记':['Recent entries','Últimas entradas'],
'翻看时光的目录':['Explore the archive','Explorar el archivo'],
'← 返回首页':['← Home','← Inicio'],
'从最近的一页，慢慢往回翻。':['Start with the latest page and wander back in time.','Desde la última página, volvamos poco a poco atrás en el tiempo.'],
'搜索日记内容…':['Search entries…','Buscar entradas…'],
'按年份筛选':['Filter by year','Filtrar por año'],
'所有年份':['All years','Todos los años'],
'排序方式':['Sort order','Orden'],
'时间：新 → 旧':['Date: newest first','Fecha: más recientes'],
'时间：旧 → 新':['Date: oldest first','Fecha: más antiguas'],
'字数：多 → 少':['Length: longest first','Longitud: más largas'],
'字数：少 → 多':['Length: shortest first','Longitud: más cortas'],
'全部日记':['All entries','Todas las entradas'],
'最近的日记在上面':['Newest entries first','Las más recientes primero'],
'最早的日记在上面':['Oldest entries first','Las más antiguas primero'],
'文字较长的在上面':['Longest entries first','Las más largas primero'],
'文字较短的在上面':['Shortest entries first','Las más cortas primero'],
'日历显示模式':['Calendar view','Vista del calendario'],
'月历':['Month','Mes'],
'年历':['Year','Año'],
'上个月':['Previous month','Mes anterior'],
'下个月':['Next month','Mes siguiente'],
'上一年':['Previous year','Año anterior'],
'下一年':['Next year','Año siguiente'],
'有日记的日子':['Days with entries','Días con entradas'],
'点击标记直接阅读':['Select a marked day to read','Elige un día marcado para leer'],
'正在读取日记…':['Opening the journal…','Abriendo el diario…'],
'阅读这一页 ↗':['Read this entry ↗','Leer esta entrada ↗'],
'翻开这页 ↗':['Turn to this page ↗','Abrir esta página ↗'],
'还没有保存的日记。':['No entries yet.','Todavía no hay entradas.'],
'没有找到相应的日记。':['No matching entries.','No se encontraron entradas.'],
'输入关键词，寻找写在纸上的日子。':['Enter a keyword to find a day written on paper.','Escribe una palabra para encontrar un día escrito en papel.'],
'没有找到匹配结果。':['No results found.','No se encontraron resultados.'],
'没有日记':['No entry','Sin entrada'],
'有日记':['Journal entry','Entrada del diario'],
'读取失败，请检查网络后刷新':['Could not load the journal. Check your connection and refresh.','No se pudo cargar el diario. Comprueba tu conexión y actualiza.'],
'返回目录':['Back to archive','Volver al archivo'],
'返回首页':['Back to home','Volver al inicio'],
'返回日历':['Back to calendar','Volver al calendario'],
'手写日记图片':['Handwritten journal scan','Imagen del diario manuscrito'],
'日记手写照片':['Handwritten journal photo','Foto del diario manuscrito'],
'手写日记扫描照片':['Handwritten journal scan','Imagen del diario manuscrito'],
'缩小图片':['Zoom out','Reducir imagen'],
'放大图片':['Zoom in','Ampliar imagen'],
'日记文字和校对':['Journal text and corrections','Texto y correcciones del diario'],
'TRANSCRIPTION · 可校对':['TRANSLATION · EDIT ORIGINAL','TRADUCCIÓN · CORREGIR ORIGINAL'],
'导出校对 JSON ↓':['Export corrections ↓','Exportar correcciones ↓'],
'下载 JSON 后发给 ChatGPT，或放入桌面\\1文件夹，下次由我通过 MCP 同步':['Send the exported JSON to ChatGPT or place it in the Desktop/1 folder for the next sync.','Envía el JSON exportado a ChatGPT o guárdalo en Escritorio/1 para la próxima sincronización.'],
'日记翻页':['Journal pagination','Páginas del diario'],
'← 上一页':['← Previous','← Anterior'],
'下一页 →':['Next →','Siguiente →'],
'校对':['Edit original','Corregir original'],
'标题':['Title','Título'],
'出现的人（以逗号分隔）':['People (comma-separated)','Personas (separadas por comas)'],
'转录文字':['Original transcription','Transcripción original'],
'修改先保存在这台设备。导出 JSON 后发给 ChatGPT，或放入桌面\\1 文件夹，让我同步到 GitHub。':['Changes are saved on this device. Export the JSON and send it to ChatGPT or put it in Desktop/1 to sync to GitHub.','Los cambios se guardan en este dispositivo. Exporta el JSON y envíalo a ChatGPT o guárdalo en Escritorio/1 para sincronizarlo con GitHub.'],
'取消':['Cancel','Cancelar'],
'保存校对':['Save corrections','Guardar correcciones'],
'修改文字 ✎':['Edit original ✎','Corregir original ✎'],
'（暂无转录文字）':['(No transcription yet)','(Todavía sin transcripción)'],
'人物：':['People: ','Personas: '],
'部分手写内容尚待人工校对，请以左侧原稿为准。':['Some handwritten passages still need checking. Please refer to the original scan.','Algunos pasajes aún requieren revisión. Consulta la imagen original.'],
'✓ 此设备已人工校对；可导出后同步其他设备。':['✓ Corrected on this device. Export to sync to other devices.','✓ Corregido en este dispositivo. Exporta para sincronizar con otros dispositivos.'],
'标题和文字不能为空':['Title and text cannot be empty.','El título y el texto no pueden estar vacíos.'],
'本机保存失败，请复制校对内容':['Could not save locally. Please copy your corrections.','No se pudo guardar. Copia las correcciones.'],
'已保存到此设备；导出校对文件可跨设备同步':['Saved to this device. Export corrections to sync across devices.','Guardado en este dispositivo. Exporta las correcciones para sincronizarlas.'],
'暂无需要导出的校对':['No corrections to export.','No hay correcciones para exportar.'],
'校对文件已导出':['Corrections exported.','Correcciones exportadas.'],
'暂无需要复制的校对':['No corrections to copy.','No hay correcciones para copiar.'],
'已复制校对内容':['Corrections copied.','Correcciones copiadas.'],
'复制失败，请点击导出校对':['Copy failed. Please export corrections instead.','No se pudo copiar. Exporta las correcciones.'],
'当前校对尚未保存，确定翻页吗？':['Your edits are unsaved. Turn the page anyway?','Los cambios no se han guardado. ¿Cambiar de página?'],
'请在文字区域点击「修改文字」保存校对':['Choose Edit original to save corrections.','Pulsa Corregir original para guardar los cambios.'],
'读取失败':['Load failed','Error de carga'],
'暂时无法加载日记，请检查网络后刷新。':['The journal could not be loaded. Check your connection and refresh.','No se pudo cargar el diario. Comprueba tu conexión y actualiza.'],
'日记加载失败':['Could not load the journal.','No se pudo cargar el diario.'],
'尚无译文，以下为中文原文。':['No translation available yet. The Chinese original is shown below.','Todavía no hay traducción. A continuación se muestra el original en chino.'],
'原文已校对，译文尚未更新。以下为中文原文。':['The original has been corrected, but its translation has not been updated. The Chinese original is shown below.','Se ha corregido el original, pero la traducción aún no se ha actualizado. Se muestra el original en chino.'],
'译文':['Translation','Traducción'],
'中文原文':['Chinese original','Original en chino']
};
export const t=s=>lang==='zh'?s:(pairs[s]?.[lang==='en'?0:1]??s);
const forms={
entries:['{n} 篇日记','{n} {entry}','{n} {entry}'],
notebooks:['{n} 篇手记','{n} {entry}','{n} {entry}'],
loaded:['{n} 篇手记 · 从 GitHub 读取','{n} {entry} · from GitHub','{n} {entry} · desde GitHub'],
updated:['已更新 · {n} 篇日记','Updated · {n} {entry}','Actualizado · {n} {entry}'],
calendar:['{days} 天记录 · {n} 篇日记','{days} {day} with entries · {n} {entry}','{days} {day} con entradas · {n} {entry}'],
days:['{days} 天','{days} {day}','{days} {day}'],
words:['{n} 字','{n} {word}','{n} {word}'],
page:['{i} / {n} 页','{i} / {n} pages','{i} / {n} páginas'],
linkedWords:['关联日记 {n} 字','Related entries · {n} {word}','Entradas relacionadas · {n} {word}'],
local:['{n} 篇本机校对，导出后可同步','{n} local {correction} · export to sync','{n} {correction} locales · exporta para sincronizar']
};
export function msg(k,values={}){
 const n=values.n,days=values.days;
 const entry=lang==='es'?(n===1?'entrada':'entradas'):(n===1?'entry':'entries');
 const day=lang==='es'?(days===1?'día':'días'):(days===1?'day':'days');
 const correction=lang==='es'?(n===1?'corrección':'correcciones'):(n===1?'correction':'corrections');
 const word=lang==='es'?(n===1?'palabra':'palabras'):(n===1?'word':'words');
 const v={...values,entry,day,correction,word};
 return (forms[k]?.[supported.indexOf(lang)]||k).replace(/\{(\w+)\}/g,(_,x)=>String(v[x]??''));
}
export const formatDate=d=>new Intl.DateTimeFormat(locale,{year:'numeric',month:'long',day:'numeric'}).format(new Date(d+'T12:00:00'));
export const monthName=(y,m,withYear=false)=>new Intl.DateTimeFormat(locale,withYear?{year:'numeric',month:'long'}:{month:'long'}).format(new Date(y,m,1,12));
export const yearName=y=>lang==='zh'?y+' 年':String(y);
export const weekdays=lang==='zh'?['一','二','三','四','五','六','日']:lang==='es'?['L','M','X','J','V','S','D']:['M','T','W','T','F','S','S'];
export function linkLang(url){const u=new URL(url,location.href);u.searchParams.set('lang',lang);return u.pathname+u.search+u.hash}
export function localizeStatic(){
 document.documentElement.lang=locale;
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let node;while(node=walker.nextNode()){if(node.parentElement?.closest('script,style'))continue;const s=node.nodeValue.trim();if(s&&t(s)!==s)node.nodeValue=node.nodeValue.replace(s,t(s))}
 for(const el of document.querySelectorAll('[aria-label],[placeholder],[title],[alt]'))for(const a of ['aria-label','placeholder','title','alt'])if(el.hasAttribute(a))el.setAttribute(a,t(el.getAttribute(a)));
 document.title=t(document.title);
 const desc=document.querySelector('meta[name="description"]');if(desc)desc.content=t(desc.content);
 const trigger=document.getElementById('languageButton'),menu=document.getElementById('languageMenu');
 if(trigger&&menu){
  const options=[...menu.querySelectorAll('[data-language]')],active=options.find(o=>o.dataset.language===lang);
  document.getElementById('languageLabel').textContent={zh:'中文',en:'English',es:'Español'}[lang];
  for(const o of options)o.setAttribute('aria-checked',String(o===active));
  function close(focus=false){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus()}
  function open(){menu.hidden=false;trigger.setAttribute('aria-expanded','true');active?.focus({preventScroll:true})}
  trigger.onclick=()=>menu.hidden?open():close(true);
  trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open()}});
  menu.addEventListener('keydown',e=>{let n=options.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close(true)}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();n=e.key==='Home'?0:e.key==='End'?options.length-1:(n+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;options[n].focus()}else if(e.key==='Tab')close()});
  for(const o of options)o.onclick=()=>{const next=o.dataset.language;if(next===lang){close(true);return}try{localStorage.setItem('leaves.language',next)}catch{}const u=new URL(location.href);u.searchParams.set('lang',next);location.assign(u.href)};
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.language-picker'))close()});
 }
 for(const a of document.querySelectorAll('a.brand,a.reader-logo'))a.href=linkLang(a.getAttribute('href'));
 const head=document.querySelector('.weekday-row');if(head)head.querySelectorAll('span').forEach((el,i)=>el.textContent=weekdays[i]);
}
const translationSets={};
export async function loadTranslations(all=false,refresh=false){
 const languages=all?['en','es']:lang==='zh'?[]:[lang];
 const outcomes=await Promise.all(languages.map(async l=>{
  try{const response=await fetch('../journal-data/translations-'+l+'.json?v=20',{cache:refresh?'reload':'default'});if(!response.ok)throw new Error(String(response.status));const data=await response.json();translationSets[l]=data.entries||{};return true}catch(e){console.warn('Translation unavailable',l,e);return false}
 }));
 return outcomes.every(Boolean);
}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16).padStart(8,'0')}
export function displayEntry(e){
 if(lang==='zh')return {...e,translated:false,translationNote:''};
 const v=translationSets[lang]?.[e.id];
 if(v&&v.source===hash(e.title+'\n'+e.text)&&typeof v.text==='string'&&v.text.trim())return {...e,title:v.title,text:v.text,translated:true,translationNote:''};
 return {...e,title:e.title,translated:false,translationNote:t(v?.text?'原文已校对，译文尚未更新。以下为中文原文。':'尚无译文，以下为中文原文。')};
}

export function searchVariants(e){
 const variants=[{language:'zh',title:e.title,text:e.text}];
 for(const l of ['en','es']){const v=translationSets[l]?.[e.id];if(v&&v.source===hash(e.title+'\n'+e.text)&&typeof v.text==='string'&&v.text.trim())variants.push({language:l,title:v.title,text:v.text})}
 return variants.sort((a,b)=>Number(b.language===lang)-Number(a.language===lang));
}
