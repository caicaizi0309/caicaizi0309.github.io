// Refract the live backdrop through a rounded convex rim. No external dependencies.
const selector='.desktop-nav,#languageButton,.language-menu,.header-actions .refresh,.wallpaper-button,.filter-trigger,.filter-menu,.search-filter,.search-field,.calendar-toggle,.calendar-arrow,.reader-back,.edit-entry,.edit-actions button,.correction-buttons button,.dialog-toolbar button';
const NS='http://www.w3.org/2000/svg';
const supported=CSS.supports('backdrop-filter','url("#leaves-lens")')&&/(Chrome|Chromium|Edg)\//.test(navigator.userAgent)&&!/iPhone|iPad|iPod/.test(navigator.userAgent);
const svg=document.createElementNS(NS,'svg');svg.setAttribute('aria-hidden','true');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.style.cssText='position:fixed;left:0;top:0;pointer-events:none;overflow:hidden';
const defs=document.createElementNS(NS,'defs');svg.append(defs);document.body.append(svg);
const make=(tag,attrs)=>{const node=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));return node};
let serial=0;
const controls=new Map();
function refresh(el){
 const state=controls.get(el);if(!state||!el.isConnected)return;
 const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(w<2||h<2)return;
 const radius=Math.min(w/2,h/2,parseFloat(getComputedStyle(el).borderTopLeftRadius)||0),key=w+':'+h+':'+radius;
 if(state.key===key)return;state.key=key;
 if(!supported)return;
 const cw=Math.min(640,w),ch=Math.min(400,h);
 const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;const ctx=canvas.getContext('2d');if(!ctx)return;
 const data=ctx.createImageData(cw,ch),rim=Math.min(15,h*.32,w*.32),strength=Math.min(15,h*.32),scale=2*strength;
 // Sample slightly inward at the edge of the capsule; no displacement in the flat center.
 for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
  const px=(x+.5)*w/cw-w/2,py=(y+.5)*h/ch-h/2;
  const qx=Math.abs(px)-w/2+radius,qy=Math.abs(py)-h/2+radius;
  const ox=Math.max(qx,0),oy=Math.max(qy,0),length=Math.hypot(ox,oy);
  const distance=length+Math.min(Math.max(qx,qy),0)-radius;
  let nx=0,ny=0;if(length>0){nx=Math.sign(px)*ox/length;ny=Math.sign(py)*oy/length}else if(qx>qy){nx=Math.sign(px)}else{ny=Math.sign(py)}
  const u=Math.max(0,Math.min(1,-distance/rim));const mag=distance<=0?Math.pow(Math.cos(u*Math.PI/2),1.65):0;
  const k=(y*cw+x)*4;data.data[k]=Math.round(128-127*nx*mag);data.data[k+1]=Math.round(128-127*ny*mag);data.data[k+2]=128;data.data[k+3]=255;
 }
 ctx.putImageData(data,0,0);
 const id='leaves-lens-'+(++serial),filter=make('filter',{id,x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'});
 filter.append(make('feImage',{href:canvas.toDataURL('image/png'),x:0,y:0,width:w,height:h,preserveAspectRatio:'none',result:'lensMap'}));
 filter.append(make('feDisplacementMap',{in:'SourceGraphic',in2:'lensMap',scale,xChannelSelector:'R',yChannelSelector:'G'}));
 defs.append(filter);const previous=state.filter;state.filter=filter;
 el.style.setProperty('--liquid-lens','url("#'+id+'")');el.classList.add('liquid-refracts');previous?.remove();
}
const observer=new ResizeObserver(entries=>{for(const e of entries)refresh(e.target)});
function scan(){
 for(const [el,state] of controls)if(!el.isConnected){observer.unobserve(el);state.filter?.remove();controls.delete(el)}
 for(const el of document.querySelectorAll(selector))if(!controls.has(el)){
  el.classList.add('liquid-control');controls.set(el,{});observer.observe(el);refresh(el)
 }
}
let pending=0;new MutationObserver(records=>{if(!records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(selector)||n.querySelector(selector)))))return;if(!pending)pending=requestAnimationFrame(()=>{pending=0;scan()})}).observe(document.body,{childList:true,subtree:true});
scan();
