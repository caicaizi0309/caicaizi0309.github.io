// v21: convex rounded glass, Snell-law displacement and directional Fresnel highlights.
const selector='.desktop-nav,#languageButton,.language-menu,.header-actions .refresh,.wallpaper-button,.filter-trigger,.filter-menu,.search-filter,.search-field,.calendar-toggle,.calendar-arrow,.reader-back,.edit-entry,.edit-actions button,.correction-buttons button,.dialog-toolbar button';
const NS='http://www.w3.org/2000/svg';
const supported=CSS.supports('backdrop-filter','url("#leaves-lens")')&&/(Chrome|Chromium|Edg)\//.test(navigator.userAgent)&&!/iPhone|iPad|iPod/.test(navigator.userAgent);
const svg=document.createElementNS(NS,'svg');svg.setAttribute('aria-hidden','true');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.style.cssText='position:fixed;left:0;top:0;pointer-events:none;overflow:hidden';
const defs=document.createElementNS(NS,'defs');svg.append(defs);document.body.append(svg);
const make=(tag,attrs)=>{const node=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));return node};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
let serial=0;const controls=new Map(),textures=new Map();
function makeLens(w,h,r){
 const cw=Math.min(w,768),ch=Math.min(h,400),lens=document.createElement('canvas'),shine=document.createElement('canvas');
 lens.width=shine.width=cw;lens.height=shine.height=ch;
 const ctx=lens.getContext('2d'),sc=shine.getContext('2d'),map=ctx.createImageData(cw,ch),light=sc.createImageData(cw,ch);
 const rim=Math.min(25,h*.46,w*.46),thickness=Math.min(49,h*.88),maxShift=thickness*.48,ior=1.50;
 for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
  const px=(x+.5)*w/cw-w/2,py=(y+.5)*h/ch-h/2;
  const qx=Math.abs(px)-w/2+r,qy=Math.abs(py)-h/2+r,ox=Math.max(qx,0),oy=Math.max(qy,0),len=Math.hypot(ox,oy);
  const d=-(len+Math.min(Math.max(qx,qy),0)-r);
  let nx=0,ny=0;if(len>0){nx=Math.sign(px)*ox/len;ny=Math.sign(py)*oy/len}else if(qx>qy)nx=Math.sign(px);else ny=Math.sign(py);
  // Profile z(u) = (1 - (1-u)^4)^(1/4), a convex shoulder with a flat center.
  const u=clamp(d/rim,.012,1),v=1-u,z=Math.pow(1-v**4,.25);
  const slope=(thickness/rim)*v**3/Math.max(.025,z**3);
  const incidence=Math.atan(slope),transmitted=Math.asin(Math.sin(incidence)/ior);
  const travel=thickness*(.55+.45*z);
  const shift=Math.min(maxShift,travel*Math.tan(incidence-transmitted)*.62)*smooth(-.7,1.3,d);
  const k=(y*cw+x)*4;
  map.data[k]=Math.round(127.5-127.5*nx*shift/maxShift);map.data[k+1]=Math.round(127.5-127.5*ny*shift/maxShift);map.data[k+2]=128;map.data[k+3]=255;
  // Two opposing reflections, not a constant white outline.
  const f=.04+.96*(1-Math.cos(incidence))**5;
  const topLight=Math.max(0,-.48*nx-.88*ny),bottomLight=Math.max(0,.65*nx+.76*ny);
  const edge=Math.exp(-(((d-1.65)/1.4)**2)),shoulder=Math.exp(-(((d-rim*.28)/(rim*.23))**2));
  const bright=clamp(edge*(.8*topLight**3+.52*bottomLight**5)+shoulder*(.30*topLight**4+.17*bottomLight**3)+f*.08);
  const shade=clamp(shoulder*.17*Math.max(0,.40*nx+.92*ny)*(1-bottomLight**6));
  const alpha=clamp(bright*.55+shade*.65)*smooth(-.6,.5,d);
  const tone=alpha?Math.round((255*bright+42*shade)/Math.max(.0001,bright+shade)):255;
  light.data[k]=tone;light.data[k+1]=Math.min(255,tone+3);light.data[k+2]=Math.min(255,tone+5);light.data[k+3]=Math.round(alpha*255);
 }
 ctx.putImageData(map,0,0);sc.putImageData(light,0,0);
 const id='leaves-lens-'+(++serial),filter=make('filter',{id,x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'});
 filter.append(make('feImage',{href:lens.toDataURL('image/png'),x:0,y:0,width:w,height:h,preserveAspectRatio:'none',result:'lensMap'}));
 filter.append(make('feDisplacementMap',{in:'SourceGraphic',in2:'lensMap',scale:2*maxShift,xChannelSelector:'R',yChannelSelector:'G'}));
 if(supported)defs.append(filter);
 return {filter,id,shine:shine.toDataURL('image/png'),refs:0};
}
function release(state){if(!state.texture)return;const t=state.texture;if(--t.refs<=0){t.filter.remove();textures.delete(state.key)}state.texture=null}
function refresh(el){
 const state=controls.get(el);if(!state||!el.isConnected)return;
 const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(w<2||h<2)return;
 const radius=Math.min(w/2,h/2,parseFloat(getComputedStyle(el).borderTopLeftRadius)||0),key=w+':'+h+':'+radius;
 if(state.key===key)return;release(state);state.key=key;
 let t=textures.get(key);if(!t){t=makeLens(w,h,radius);textures.set(key,t)}t.refs++;state.texture=t;
 el.style.setProperty('--glass-specular','url("'+t.shine+'")');el.style.setProperty('--liquid-lens','url("#'+t.id+'")');if(supported)el.classList.add('liquid-refracts');
}
const observer=new ResizeObserver(entries=>{for(const e of entries)refresh(e.target)});
function scan(){
 for(const [el,state] of controls)if(!el.isConnected){observer.unobserve(el);release(state);controls.delete(el)}
 for(const el of document.querySelectorAll(selector))if(!controls.has(el)){
  el.classList.add('liquid-control');controls.set(el,{});observer.observe(el);refresh(el)
 }
}
let pending=0;new MutationObserver(records=>{if(!records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(selector)||n.querySelector(selector)))))return;if(!pending)pending=requestAnimationFrame(()=>{pending=0;scan()})}).observe(document.body,{childList:true,subtree:true});
scan();
