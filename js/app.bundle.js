/* MOTION LAB offline runtime. Generated from ES modules by scripts/build.py */
(function(){
"use strict";

/* SOURCE: js/core/util.js */
const $=s=>document.querySelector(s);
function uniqueId(){return globalThis.crypto?.randomUUID?.()||'ml-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12)}
function clamp(n,a,b){return Math.max(a,Math.min(b,n))}
function rand(a=0,b=1){return a+Math.random()*(b-a)}
function seeded(seed){let s=(Number(seed)||1)>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function color(hex,a=1){if(a===1)return hex;const c=hex.replace('#','');const n=parseInt(c.length===3?c.split('').map(x=>x+x).join(''):c,16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
function controlSection(title,content){return `<section class="section"><button type="button" class="section-title" aria-expanded="true">${title} <span aria-hidden="true">⌄</span></button><div class="section-content">${content}</div></section>`}
function range(id,label,value,min,max,step=1,suffix=''){return `<div class="field"><label class="field-label" for="${id}">${label}<span class="field-value" id="${id}Val">${(+value).toFixed(step<1?1:0)}${suffix}</span></label><input id="${id}" type="range" value="${value}" min="${min}" max="${max}" step="${step}" data-suffix="${suffix}"></div>`}
function textfield(id,label,value='',type='text'){return `<div class="field"><label class="field-label" for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}"></div>`}
function select(id,label,choices,current){return `<div class="field"><label class="field-label" for="${id}">${label}</label><select id="${id}">${choices.map(o=>{const[v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`}).join('')}</select></div>`}
function button(id,label,active=false,cls=''){return `<button id="${id}" class="action-button ${active?'active':''} ${cls}">${label}</button>`}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function formatTime(ms){return Number(ms).toFixed(2)+' ms'}
const palettes=[['#d9f45b','#9cb62b','#f2f2ee','#7a858a'],['#ff7049','#ffbd77','#ffe5d9','#311c25'],['#a992ff','#4f80ff','#f3d9ff','#39d2c0'],['#f5e6ce','#141414','#e44f2b','#8eaf9e'],['#77faff','#2e95e3','#fff5b8','#d65fca']];


/* SOURCE: js/core/storage.js */
const DB='motion-lab-projects';
const STORE='projects';
const BACKUP_KEY='motion-lab-projects-fallback-v1';
let storageMode='indexeddb';

function fallbackOperation(method,arg){
  if(typeof localStorage==='undefined')throw Error('Local storage is unavailable: please export a JSON copy');
  let items=JSON.parse(localStorage.getItem(BACKUP_KEY)||'[]');
  if(!Array.isArray(items))items=[];
  if(method==='getAll')return items;
  if(method==='get')return items.find(item=>item.id===arg);
  if(method==='put'){
    const index=items.findIndex(item=>item.id===arg.id);
    if(index<0)items.push(arg);else items[index]=arg;
    localStorage.setItem(BACKUP_KEY,JSON.stringify(items));
    return arg.id;
  }
  if(method==='delete'){
    localStorage.setItem(BACKUP_KEY,JSON.stringify(items.filter(item=>item.id!==arg)));
    return undefined;
  }
  throw Error('Unsupported storage operation');
}


function db(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB,1);
    request.onupgradeneeded=()=>{
      const connection=request.result;
      if(!connection.objectStoreNames.contains(STORE))connection.createObjectStore(STORE,{keyPath:'id'});
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||Error('Could not open local project storage'));
    request.onblocked=()=>reject(Error('Local storage is blocked by another open tab'));
  });
}

async function operation(method,arg){
  if(storageMode==='localstorage')return fallbackOperation(method,arg);
  let database;
  try{database=await db()}catch(error){
    if(error?.name==='SecurityError'||error?.name==='InvalidStateError'||(typeof indexedDB==='undefined')){storageMode='localstorage';return fallbackOperation(method,arg)}
    throw error;
  }
  try{
    return await new Promise((resolve,reject)=>{
      const transaction=database.transaction(STORE,method==='get'||method==='getAll'?'readonly':'readwrite');
      const request=transaction.objectStore(STORE)[method](...(arg===undefined?[]:[arg]));
      let result;
      request.onsuccess=()=>{result=request.result};
      request.onerror=()=>reject(request.error||Error('Project storage operation failed'));
      transaction.oncomplete=()=>resolve(result);
      transaction.onerror=()=>reject(transaction.error||Error('Project transaction failed'));
      transaction.onabort=()=>reject(transaction.error||Error('Project transaction was canceled'));
    });
  }finally{database.close()}
}

const projects={getAll:()=>operation('getAll'),get:id=>operation('get',id),put:value=>operation('put',value),delete:id=>operation('delete',id)};
function safeJSON(data){
  if(!data||typeof data!=='object'||!['kinetic','particles','posters','algorithms'].includes(data.engine)||!data.state||typeof data.state!=='object'||Array.isArray(data.state))throw Error('Invalid MOTION LAB project JSON');
  return data;
}


/* SOURCE: js/core/export.js */

function png(canvas,name='motion-lab.png'){
  return new Promise((resolve,reject)=>{
    try{canvas.toBlob(blob=>{
      if(!blob)return reject(new Error('Canvas export failed'));
      download(blob,name);resolve(blob);
    },'image/png')}
    catch(err){reject(err)}
  });
}
function json(obj,name){download(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}),name)}

async function record(canvas,seconds=5){
  if(!canvas.captureStream||!window.MediaRecorder)throw Error('Video recording is not supported in this browser');
  const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!type)throw Error('This browser does not support WebM recording');
  const stream=canvas.captureStream(30);
  try{
    const recorder=new MediaRecorder(stream,{mimeType:type});
    return await new Promise((resolve,reject)=>{
      const chunks=[];
      let finished=false;
      let timer;
      const cleanup=()=>{clearTimeout(timer);stream.getTracks().forEach(t=>t.stop())};
      const fail=err=>{
        if(finished)return;
        finished=true;cleanup();
        try{if(recorder.state!=='inactive')recorder.stop()}catch(e){}
        reject(err instanceof Error?err:Error('Recording failed'));
      };
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
      recorder.onerror=()=>fail(Error('Recording failed'));
      recorder.onstop=()=>{
        if(finished)return;
        finished=true;cleanup();
        const blob=new Blob(chunks,{type});
        if(!blob.size){reject(Error('Recording produced an empty video'));return}
        download(blob,'motion-lab-recording.webm');resolve(blob);
      };
      try{
        recorder.start(200);
        timer=setTimeout(()=>{try{if(recorder.state!=='inactive')recorder.stop()}catch(err){fail(err)}},seconds*1000);
      }catch(err){fail(err)}
    });
  }finally{stream.getTracks().forEach(t=>t.stop())}
}


/* SOURCE: js/core/gallery.js */
/* Homepage dual-theme gallery with dependency-free spring physics and live canvas previews. */
class Gallery {
  constructor(app) {
    this.app=app;
    this.cards=[...document.querySelectorAll('[data-open-engine]')].filter(el=>el.classList.contains('gallery-card')||el.classList.contains('light-engine-card')||el.classList.contains('reference-card'));
    this.previews=[...document.querySelectorAll('canvas[data-preview]')].map(canvas=>({canvas,name:canvas.dataset.preview}));
    this.springs=new Map();
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
    this.frameHandle=0;this.lastDraw=0;this.lastSpringTime=0;this.opening=false;this.activePortal=null;this.introPlayed=false;
    // A small cursor-following specular highlight makes the glass feel physical
    // without moving the high-fidelity reference image or obscuring its controls.
    const glass=document.getElementById('referenceStage');
    glass?.addEventListener('pointermove',e=>{
      const r=glass.getBoundingClientRect();
      glass.style.setProperty('--glint-x',((e.clientX-r.left)/r.width*100).toFixed(2)+'%');
      glass.style.setProperty('--glint-y',((e.clientY-r.top)/r.height*100).toFixed(2)+'%');
      glass.classList.add('glass-hover');
    },{passive:true});
    glass?.addEventListener('pointerleave',()=>glass.classList.remove('glass-hover'));
    // Ambient reactive surfaces: the dark grid follows the pointer, and empty areas
    // emit a restrained ripple on click. These are visual effects, not fake controls.
    const darkShell=document.querySelector('.gallery-dark-shell');
    darkShell?.addEventListener('pointermove',event=>{
      const r=darkShell.getBoundingClientRect();
      darkShell.style.setProperty('--gmx',((event.clientX-r.left)/r.width*100).toFixed(2)+'%');
      darkShell.style.setProperty('--gmy',((event.clientY-r.top)/r.height*100).toFixed(2)+'%');
    },{passive:true});
    [darkShell,glass].forEach(surface=>surface?.addEventListener('pointerdown',event=>{
      if(event.target.closest('button,a,input,select,textarea,nav,dialog')||this.reduced.matches)return;
      const r=surface.getBoundingClientRect();
      const circle=document.createElement('span');circle.className='gallery-pointer-wave';
      circle.style.left=(event.clientX-r.left)+'px';circle.style.top=(event.clientY-r.top)+'px';
      surface.appendChild(circle);
      circle.addEventListener('animationend',()=>circle.remove(),{once:true});
    },{passive:true}));
    document.querySelector('#galleryBrand')?.addEventListener('click',()=>this.pulseCards());
    for(const card of this.cards){
      const isDark=card.classList.contains('gallery-card');
      const state={x:0,vy:0,rotX:0,rotY:0,vrX:0,vrY:0,scale:1,vs:0,goalY:0,goalX:0,goalRX:0,goalRY:0,goalS:1,hover:false,press:false,active:card.classList.contains('is-active')};
      this.springs.set(card,state);
      const move=(e)=>{
        if(this.reduced.matches)return;
        const b=card.getBoundingClientRect();
        const x=(e.clientX-(b.left+b.width/2))/(b.width/2);
        const y=(e.clientY-(b.top+b.height/2))/(b.height/2);
        state.goalRY=Math.max(isDark?-3:-5,Math.min(isDark?3:5,x*(isDark?2.6:4.2)));
        state.goalRX=Math.max(isDark?-3:-4,Math.min(isDark?3:4,-y*(isDark?2.2:3.1)));
        card.style.setProperty('--mx',`${x*(isDark?8:5)}px`);
        card.style.setProperty('--my',`${y*(isDark?6:4)}px`);
        if(isDark){
          card.style.setProperty('--icon-tilt-y',`${(x*8).toFixed(2)}deg`);
          card.style.setProperty('--icon-tilt-x',`${(-y*7).toFixed(2)}deg`);
          card.style.setProperty('--glow-x',`${((x+1)*50).toFixed(1)}%`);
          card.style.setProperty('--glow-y',`${((y+1)*50).toFixed(1)}%`);
        }
      };
      card.addEventListener('pointerenter',()=>{state.hover=true;this.goal(state,isDark)});
      card.addEventListener('pointermove',move);
      card.addEventListener('pointerleave',()=>{state.hover=false;state.press=false;state.goalRX=0;state.goalRY=0;card.style.setProperty('--mx','0px');card.style.setProperty('--my','0px');if(isDark){card.style.setProperty('--icon-tilt-x','0deg');card.style.setProperty('--icon-tilt-y','0deg');card.style.setProperty('--glow-x','50%');card.style.setProperty('--glow-y','38%')}this.goal(state,isDark)});
      card.addEventListener('pointerdown',e=>{if(e.button===0){state.press=true;this.goal(state,isDark)}});
      card.addEventListener('pointerup',()=>{state.press=false;this.goal(state,isDark)});
      card.addEventListener('pointercancel',()=>{state.press=false;this.goal(state,isDark)});
      card.addEventListener('focus',()=>{card.classList.add('is-focused')});
      card.addEventListener('blur',()=>{card.classList.remove('is-focused')});
      card.addEventListener('click',()=>this.open(card));
      this.goal(state,isDark);
    }
  }
  pulseCards(){
    for(const [index,card] of this.cards.entries()){
      if(!card.classList.contains('gallery-card')||!this.visible())continue;
      const state=this.springs.get(card);
      state.goalY=-16-index*1.7;
      setTimeout(()=>this.goal(state,true),190+index*65);
    }
  }
  // Animate the same four cards between layouts using a true, damped spring.
  // Their material faces crossfade from live grayscale Canvas to pearl light assets.
  transitionTheme(next){
    const current=document.body.classList.contains('light')?'light':'dark';
    if(current===next)return;
    if(!this.visible()||this.reduced.matches){this.app.applyTheme(next);return}
    // Cancel an in-flight transition without retaining duplicated cards or handlers.
    this.finishThemeMorph?.();
    const names=['kinetic','particles','posters','algorithms'];
    const selected=(name,style)=>this.cards.find(c=>c.dataset.openEngine===name&&(
      style==='dark'?c.classList.contains('gallery-card'):
      (window.matchMedia('(max-width:849px)').matches?c.classList.contains('light-engine-card'):c.classList.contains('reference-card'))
    ));
    const sources=names.map(n=>selected(n,current));
    const origins=sources.map(c=>c.getBoundingClientRect());
    document.body.classList.add('theme-morphing','theme-morph-from-'+current);
    this.app.applyTheme(next);
    // The target state is already laid out under the currently visible theme curtain.
    const destinations=names.map(n=>selected(n,next));
    const goals=destinations.map(c=>c.getBoundingClientRect());
    if(origins.some(r=>r.width<10)||goals.some(r=>r.width<10)){
      document.body.classList.remove('theme-morphing','theme-morph-from-'+current);
      return;
    }
    const curtain=document.querySelector(current==='dark'?'.gallery-dark-shell':'.gallery-light-shell');
    curtain.style.opacity='1';
    const layer=document.createElement('div');layer.className='theme-morph-layer';layer.setAttribute('aria-hidden','true');
    const wash=document.createElement('div');wash.className='theme-morph-wash';layer.appendChild(wash);
    const cloneFace=(source,kind)=>{
      if(kind==='dark'){
        const clone=source.cloneNode(true);clone.className='gallery-card morph-card-face-dark';
        clone.removeAttribute('data-open-engine');clone.removeAttribute('aria-label');
        clone.style.cssText='';this.copyArtwork(source,clone);return clone;
      }
      if(source.classList.contains('reference-card')){
        const img=document.createElement('img');img.src=source.querySelector('img').getAttribute('src');
        img.className='morph-card-face-light';img.alt='';return img;
      }
      const clone=source.cloneNode(true);clone.className='light-engine-card morph-card-face-light';
      clone.removeAttribute('data-open-engine');clone.removeAttribute('aria-label');
      clone.style.cssText='';this.copyArtwork(source,clone);return clone;
    };
    const cards=names.map((name,i)=>{
      const source=origins[i],target=goals[i];
      const el=document.createElement('div');el.className='theme-morph-card';
      el.style.cssText=`left:${source.left}px;top:${source.top}px;width:${source.width}px;height:${source.height}px;border-radius:${current==='light'?Math.min(24,source.height*.09):0}px;`;
      const dark=cloneFace(selected(name,'dark'),'dark');
      const light=cloneFace(selected(name,'light'),'light');
      el.append(dark,light);layer.appendChild(el);
      return {el,dark,light,
        x:source.left,y:source.top,w:source.width,h:source.height,
        vx:0,vy:0,vw:0,vh:0,target,delay:i*48};
    });
    document.body.appendChild(layer);
    this.themeMorph={layer,curtain,from:current,cards,raf:0};
    const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
    const startedAt=performance.now();let then=startedAt,elapsed=0;
    const tick=(now)=>{
      if(this.themeMorph?.layer!==layer)return;
      const dt=Math.min(.028,Math.max(.001,(now-then)/1000));then=now;elapsed=now-startedAt;
      // The old scene dissolves as the new one appears behind traveling cards.
      const scene=smooth((elapsed-100)/810);
      curtain.style.opacity=String(1-scene);
      wash.style.opacity=String(Math.sin(scene*Math.PI)*.36);
      let settled=true;
      cards.forEach((c,i)=>{
        const t=Math.max(0,elapsed-c.delay);
        if(t<=0){settled=false;return}
        // Semi-implicit damped spring: elastic but controlled without a fixed-frame assumption.
        const step=(v,vel,goal)=>{
          const a=((goal-v)*60-13.3*vel)/.9;
          const nextV=vel+a*dt;
          return [v+nextV*dt,nextV];
        };
        [c.x,c.vx]=step(c.x,c.vx,c.target.left);
        [c.y,c.vy]=step(c.y,c.vy,c.target.top);
        [c.w,c.vw]=step(c.w,c.vw,c.target.width);
        [c.h,c.vh]=step(c.h,c.vh,c.target.height);
        c.el.style.left=c.x.toFixed(2)+'px';c.el.style.top=c.y.toFixed(2)+'px';
        c.el.style.width=c.w.toFixed(2)+'px';c.el.style.height=c.h.toFixed(2)+'px';
        const progress=smooth((t-200)/610);
        const pearl=next==='light'?progress:1-progress;
        c.light.style.opacity=String(pearl);c.dark.style.opacity=String(1-pearl);
        c.el.style.borderRadius=(pearl*24).toFixed(2)+'px';
        if(Math.abs(c.x-c.target.left)>1.2||Math.abs(c.y-c.target.top)>1.2||
          Math.abs(c.w-c.target.width)>1.2||Math.abs(c.h-c.target.height)>1.2)settled=false;
      });
      if((elapsed<1150||!settled)&&elapsed<1850){
        this.themeMorph.raf=requestAnimationFrame(tick);
      }else{
        this.finishThemeMorph();
      }
    };
    this.themeMorph.raf=requestAnimationFrame(tick);
  }
  finishThemeMorph(){
    const morph=this.themeMorph;
    if(!morph)return;
    cancelAnimationFrame(morph.raf);
    morph.layer.remove();
    morph.curtain.style.opacity='';
    document.body.classList.remove('theme-morphing','theme-morph-from-dark','theme-morph-from-light');
    this.themeMorph=null;
  }
  goal(s,isDark){s.goalY=s.press?(isDark?-1:-2):s.hover?(isDark?-9:-6):s.active?(isDark?-4:-2):0;s.goalS=s.press?.984:s.hover?(isDark?1.025:1.02):s.active?(isDark?1.012:1.01):1}
  visible(){return document.body.classList.contains('home-active')}
  start(){
    if(!this.introPlayed){this.introPlayed=true;document.querySelector('#gallery').classList.add('page-entered');setTimeout(()=>document.querySelector('#gallery')?.classList.remove('page-entered'),1500)}
    if(!this.frameHandle){this.lastDraw=0;this.frameHandle=requestAnimationFrame(t=>this.frame(t))}
  }
  stop(){if(this.frameHandle)cancelAnimationFrame(this.frameHandle);this.frameHandle=0;this.lastSpringTime=0}
  frame(t){
    if(!this.visible()){this.stop();return}
    if(!this.reduced.matches){
      const dt=Math.min(.035,Math.max(1/240,(t-(this.lastSpringTime||t-16.667))/1000));
      this.lastSpringTime=t;
      const step=(current,vel,target)=>{const nv=vel+((target-current)*170-18*vel)/.9*dt;return [current+nv*dt,nv]};
      for(const [el,s] of this.springs){
        [s.x,s.vy]=step(s.x,s.vy,s.goalY);[s.rotX,s.vrX]=step(s.rotX,s.vrX,s.goalRX);[s.rotY,s.vrY]=step(s.rotY,s.vrY,s.goalRY);[s.scale,s.vs]=step(s.scale,s.vs,s.goalS);
        el.style.transform=`translate3d(0,${s.x.toFixed(2)}px,0) rotateX(${s.rotX.toFixed(2)}deg) rotateY(${s.rotY.toFixed(2)}deg) scale(${s.scale.toFixed(4)})`;
      }
    }
    if(!this.lastDraw||t-this.lastDraw>=32){this.lastDraw=t;for(const item of this.previews)this.draw(item,t/1000)}
    this.frameHandle=requestAnimationFrame(time=>this.frame(time));
  }
  copyArtwork(source,destination){let a=source.querySelector('canvas'),b=destination.querySelector('canvas');if(a&&b&&a.width){b.width=a.width;b.height=a.height;b.getContext('2d').drawImage(a,0,0)}}
  preparePortal(card,rect){const node=card.cloneNode(true);node.removeAttribute('aria-label');node.classList.add('card-portal');node.style.cssText=`left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;`;this.copyArtwork(card,node);document.querySelector('#cardPortal').appendChild(node);this.activePortal=node;return node}
  animatePortal(node,from,to,opening){if(this.reduced.matches){node.remove();this.activePortal=null;this.opening=false;return}const params=['left','top','width','height'];let values=params.map(k=>from[k]);let speeds=[0,0,0,0];const begin=performance.now();let previous=begin;node.classList.add(opening?'is-opening':'is-closing');const tick=(now)=>{if(this.activePortal!==node)return;const dt=Math.min((now-previous)/1000,.028);previous=now;for(let i=0;i<4;i++){let goal=to[params[i]];speeds[i]+=((goal-values[i])*175-19*speeds[i])/.95*dt;values[i]+=speeds[i]*dt;node.style[params[i]]=values[i].toFixed(2)+'px'}const elapsed=now-begin;const fade=opening?Math.max(0,1-(elapsed-340)/320):Math.min(1,(elapsed-80)/220);node.style.opacity=Math.max(0,Math.min(1,fade));node.style.borderColor=`rgba(255,255,255,${Math.max(.08,.3*(1-elapsed/900))})`;if(elapsed<860&&document.contains(node))requestAnimationFrame(tick);else {node.remove();this.activePortal=null;this.opening=false}};requestAnimationFrame(tick)}
  select(card){
    const engine=card?.dataset.openEngine;
    for(const item of this.cards){
      const chosen=item.dataset.openEngine===engine;
      item.classList.toggle('is-active',chosen);
      const spring=this.springs.get(item);spring.active=chosen;this.goal(spring,item.classList.contains('gallery-card'));
    }
  }
  visibleCardFor(engine){return this.cards.find(c=>c.dataset.openEngine===engine&&c.offsetParent!==null)||this.cards.find(c=>c.dataset.openEngine===engine)||this.cards[0]}
  finishTransition(){if(this.activePortal)this.activePortal.remove();this.activePortal=null;this.opening=false}
  open(card){this.finishThemeMorph?.();if(this.opening)this.finishTransition();this.select(card);this.opening=true;const from=card.getBoundingClientRect();const clone=this.preparePortal(card,from);this.app.navigate(card.dataset.openEngine,true);const to=document.querySelector('#workspace').getBoundingClientRect();this.animatePortal(clone,from,to,true)}
  close(){this.finishThemeMorph?.();if(this.opening)this.finishTransition();this.opening=true;const from=document.querySelector('#workspace').getBoundingClientRect();const mode=this.app.mode;this.app.navigate('home',true);const card=this.visibleCardFor(mode);this.select(card);const to=card.getBoundingClientRect();const clone=this.preparePortal(card,from);this.animatePortal(clone,from,to,false)}
  draw(item,time){const canvas=item.canvas;const box=canvas.getBoundingClientRect();if(box.width<1||box.height<1)return;const dpr=Math.min(devicePixelRatio||1,2);const width=Math.ceil(box.width*dpr),height=Math.ceil(box.height*dpr);if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}const c=canvas.getContext('2d');c.clearRect(0,0,width,height);c.save();c.scale(width/260,height/260);const phase=this.reduced.matches?0:time;if(item.name==='kinetic')this.kinetic(c,phase);else if(item.name==='particles')this.particles(c,phase);else if(item.name==='posters')this.posters(c,phase);else this.algorithms(c,phase);c.restore()}
  kinetic(c,t){c.save();c.translate(132,121);c.rotate(Math.sin(t*.42)*.11-.2);const arms=5;c.shadowColor='#ffffff19';c.shadowBlur=20;for(let i=0;i<arms;i++){c.save();c.rotate(i*Math.PI*2/arms);const sway=Math.sin(t*.52+i*1.6)*5;let g=c.createLinearGradient(-30,-10,124,22);g.addColorStop(0,'#202020');g.addColorStop(.18,'#969696');g.addColorStop(.39,'#d7d7d7');g.addColorStop(.61,'#565656');g.addColorStop(1,'#090909');c.beginPath();c.moveTo(-11,-19);c.bezierCurveTo(24,-35,42,-30,68+sway,-22);c.bezierCurveTo(96,-19,94,2,108+sway,15);c.bezierCurveTo(82,12,60,16,39,19);c.bezierCurveTo(12,20,-3,24,-11,20);c.closePath();c.fillStyle=g;c.fill();c.strokeStyle='#ffffff24';c.lineWidth=.7;c.stroke();c.restore()}let ring=c.createRadialGradient(-9,-13,0,4,6,43);ring.addColorStop(0,'#d6d6d6');ring.addColorStop(.35,'#868686');ring.addColorStop(1,'#1b1b1b');c.fillStyle=ring;c.beginPath();c.ellipse(0,0,34,28,0,0,Math.PI*2);c.fill();c.restore()}
  particles(c,t){c.save();c.translate(130,125);c.rotate(Math.sin(t*.18)*.16);const g=c.createRadialGradient(-20,-20,5,0,0,108);g.addColorStop(0,'rgba(232,232,232,.15)');g.addColorStop(.55,'rgba(100,100,100,.08)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(-130,-130,260,260);for(let i=0;i<570;i++){let seed=i*2.399963229728653;let r=Math.sqrt((i+.5)/570)*104;let warp=Math.sin(seed*3+t*.28)*9+Math.sin(i*.08+t*.6)*7;const x=Math.cos(seed+t*.11)*(r+warp)*.94;const y=Math.sin(seed+t*.11)*(r+warp)*.67+Math.sin(r*.09+t*.25)*8;const z=Math.sin(seed*3+i*.17);let alpha=Math.max(.06,Math.min(.85,.35+z*.33))*(1-r/170);let radius=.6+(z+1)*.68;c.fillStyle=`rgba(220,220,220,${alpha})`;c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill()}c.restore()}
  posters(c,t){c.save();c.translate(132,128);c.rotate(Math.sin(t*.3)*.08);c.shadowColor='#ffffff18';c.shadowBlur=23;const sheets=[{points:[[-54,-98],[54,-49],[17,58],[-93,26]],color:'#909090'},{points:[[-19,-83],[88,-103],[93,48],[0,82]],color:'#666'},{points:[[-90,4],[56,-36],[94,37],[-38,101]],color:'#777'}];sheets.forEach((sh,i)=>{const p=sh.points;let g=c.createLinearGradient(p[0][0],p[0][1],p[2][0],p[2][1]);g.addColorStop(0,i===1?'#eeeeee':'#aaa');g.addColorStop(.2,i===1?'#777':'#b8b8b8');g.addColorStop(.52,'#383838');g.addColorStop(.82,'#111');g.addColorStop(1,'#7a7a7a');c.beginPath();c.moveTo(...p[0]);p.slice(1).forEach(q=>c.lineTo(...q));c.closePath();c.fillStyle=g;c.fill();c.lineWidth=.9;c.strokeStyle='#ffffff2a';c.stroke()});c.save();c.globalCompositeOperation='destination-out';c.translate(7,0);c.rotate(.3);c.fillRect(-17,-46,37,102);c.restore();c.restore()}
  algorithms(c,t){c.save();c.translate(130,131);c.rotate(Math.sin(t*.36)*.09);const count=8;for(let i=0;i<count;i++){const angle=i*Math.PI*2/count;c.save();c.rotate(angle);let g=c.createLinearGradient(-17,-13,88,25);g.addColorStop(0,'#121212');g.addColorStop(.2,'#868686');g.addColorStop(.42,'#b6b6b6');g.addColorStop(.7,'#444');g.addColorStop(1,'#080808');const w=19;c.beginPath();c.moveTo(3,-w/2);c.lineTo(85,-w*.7);c.lineTo(89,w*.1);c.lineTo(3,w/2);c.closePath();c.fillStyle=g;c.fill();c.strokeStyle='#ffffff21';c.lineWidth=.6;c.stroke();c.restore()}let g=c.createRadialGradient(-10,-12,1,0,0,31);g.addColorStop(0,'#dcdcdc');g.addColorStop(.25,'#929292');g.addColorStop(1,'#101010');c.fillStyle=g;c.beginPath();c.arc(0,0,27,0,Math.PI*2);c.fill();c.restore()}
}


/* SOURCE: js/engines/algorithm-core.js */
const SORTING=['Bubble Sort','Selection Sort','Insertion Sort','Merge Sort','Quick Sort','Heap Sort','Counting Sort','Radix Sort'];
const GRAPHS=['Breadth-First Search','Depth-First Search','Dijkstra','Bellman-Ford','A* Search','Topological Sort','Prim’s MST','Kruskal’s MST'];
const GRIDS=['BFS Pathfinding','DFS Pathfinding','Dijkstra Pathfinding','A* Pathfinding'];
const STRUCTURES=['Stack','Queue','Linked List','Binary Search Tree','Min Heap','Hash Table'];
const COMPLEXITIES={
 'Bubble Sort':['O(n)','O(n²)','O(1)','Yes'], 'Selection Sort':['O(n²)','O(n²)','O(1)','No'], 'Insertion Sort':['O(n)','O(n²)','O(1)','Yes'], 'Merge Sort':['O(n log n)','O(n log n)','O(n)','Yes'], 'Quick Sort':['O(n log n)','O(n²)','O(log n) average','No'], 'Heap Sort':['O(n log n)','O(n log n)','O(1)','No'], 'Counting Sort':['O(n + k)','O(n + k)','O(n + k)','Yes'], 'Radix Sort':['O(d(n + k))','O(d(n + k))','O(n + k)','Yes'],
 'Breadth-First Search':['O(V + E)','O(V + E)','O(V)','—'],'Depth-First Search':['O(V + E)','O(V + E)','O(V)','—'],'Dijkstra':['O((V + E) log V)','O((V + E) log V)','O(V)','—'],'Bellman-Ford':['O(VE)','O(VE)','O(V)','—'],'A* Search':['Heuristic-dependent','Exponential worst case','O(V)','—'],'Topological Sort':['O(V + E)','O(V + E)','O(V)','—'],'Prim’s MST':['O(V²)','O(V²)','O(V)','—'],'Kruskal’s MST':['O(E log E)','O(E log E)','O(V)','—']};
function runSort(name,source){let a=source.slice(),steps=[],comparisons=0,swaps=0,ops=0;const mark=(active=[],desc='',line=0,done=[])=>{steps.push({values:a.slice(),active:active.slice(),desc,line,done:done.slice(),comparisons,swaps,ops});if(steps.length>20000)throw Error('Too many visualization steps: reduce input size')};const cmp=(i,j)=>{comparisons++;ops++;mark([i,j],'Compare '+a[i]+' and '+a[j],1);return a[i]-a[j]};const swap=(i,j)=>{[a[i],a[j]]=[a[j],a[i]];swaps++;ops++;mark([i,j],'Swap positions '+i+' and '+j,2)};mark([],'Initial array',0);const n=a.length;
 if(name==='Bubble Sort'){for(let i=0;i<n;i++){let changed=false;for(let j=0;j<n-i-1;j++){if(cmp(j,j+1)>0){swap(j,j+1);changed=true}}if(!changed)break}}
 else if(name==='Selection Sort'){for(let i=0;i<n;i++){let min=i;for(let j=i+1;j<n;j++)if(cmp(j,min)<0)min=j;if(min!==i)swap(i,min)}}
 else if(name==='Insertion Sort'){for(let i=1;i<n;i++){let j=i;while(j>0){if(cmp(j-1,j)<=0)break;swap(j-1,j);j--}}}
 else if(name==='Merge Sort'){function rec(lo,hi){if(hi-lo<=1)return;const mid=(lo+hi)>>1;rec(lo,mid);rec(mid,hi);const left=a.slice(lo,mid),right=a.slice(mid,hi);let i=0,j=0,k=lo;while(i<left.length&&j<right.length){comparisons++;ops++;mark([lo+i,mid+j],'Compare merge halves',1);if(left[i]<=right[j])a[k++]=left[i++];else a[k++]=right[j++];ops++;mark([k-1],'Write merged value',2)}while(i<left.length){a[k++]=left[i++];ops++;mark([k-1],'Copy remainder',2)}while(j<right.length){a[k++]=right[j++];ops++;mark([k-1],'Copy remainder',2)}}rec(0,n)}
 else if(name==='Quick Sort'){function qs(lo,hi){if(lo>=hi)return;let pivot=a[hi],i=lo;mark([hi],`Pivot ${pivot}`,1);for(let j=lo;j<hi;j++){comparisons++;ops++;mark([j,hi],'Compare to pivot',1);if(a[j]<pivot){if(i!==j)swap(i,j);i++}}swap(i,hi);qs(lo,i-1);qs(i+1,hi)}qs(0,n-1)}
 else if(name==='Heap Sort'){function heapify(size,i){let largest=i,l=2*i+1,r=l+1;if(l<size&&cmp(l,largest)>0)largest=l;if(r<size&&cmp(r,largest)>0)largest=r;if(largest!==i){swap(i,largest);heapify(size,largest)}}for(let i=Math.floor(n/2)-1;i>=0;i--)heapify(n,i);for(let i=n-1;i>0;i--){swap(0,i);heapify(i,0)}}
 else if(name==='Counting Sort'){if(!a.every(Number.isInteger))throw Error('Counting Sort requires integers');if(n){let lo=Math.min(...a),hi=Math.max(...a),k=hi-lo+1;if(k>100000)throw Error('Value range too large for counting sort');let freq=new Array(k).fill(0);for(let x of a){freq[x-lo]++;ops++}let pos=0;for(let j=0;j<k;j++)while(freq[j]-- >0){a[pos++]=j+lo;ops++;mark([pos-1],'Place counted integer',2)}}}
 else if(name==='Radix Sort'){if(!a.every(Number.isInteger))throw Error('Radix Sort requires integers');if(n){let min=Math.min(...a);let b=a.map(x=>x-min),max=Math.max(...b);for(let exp=1;Math.floor(max/exp)>0;exp*=10){let counts=new Array(10).fill(0);for(let x of b)counts[Math.floor(x/exp)%10]++;for(let i=1;i<10;i++)counts[i]+=counts[i-1];let out=new Array(n);for(let i=n-1;i>=0;i--){let digit=Math.floor(b[i]/exp)%10;out[--counts[digit]]=b[i];ops++}b=out;for(let i=0;i<n;i++)a[i]=b[i]+min;mark([],'Stable digit pass: '+exp,2)}}}
 else throw Error('Unknown sorting algorithm: '+name);
 mark([],'Sorted successfully',3,Array.from({length:n},(_,i)=>i));return {steps,result:a.slice(),metrics:{comparisons,swaps,ops},name}}
function runGraph(name,graph,start=0,target=5){const nodes=graph.nodes||[],edges=graph.edges||[];let ids=nodes.map(n=>n.id),idset=new Set(ids),n=ids.length;if(!n)return {steps:[],result:[],metrics:{visited:0,ops:0}};if(!idset.has(start))start=ids[0];const directed=!!graph.directed;const adj=new Map(ids.map(i=>[i,[]]));for(let e of edges){if(!idset.has(e.a)||!idset.has(e.b))continue;let w=Number.isFinite(+e.w)?+e.w:1;adj.get(e.a).push({to:e.b,w});if(!directed)adj.get(e.b).push({to:e.a,w})}const steps=[],visited=new Set(),frontier=new Set(),path=[],parent=new Map(),dist=new Map(ids.map(id=>[id,Infinity]));let ops=0,current=null,description='';const snap=(desc='',line=0,highlight=[])=>{description=desc;steps.push({visited:[...visited],frontier:[...frontier],path:path.slice(),current,desc,line,highlight:highlight.slice(),ops})};snap('Initial graph');let result=[];
 if(name==='Breadth-First Search'||name==='Depth-First Search'){let stack=[start],discovered=new Set([start]);frontier.add(start);while(stack.length){let u=name==='Breadth-First Search'?stack.shift():stack.pop();frontier.delete(u);if(visited.has(u))continue;current=u;visited.add(u);ops++;snap('Visit node '+u,1);if(u===target)break;for(let edge of adj.get(u)){let v=edge.to;if(!discovered.has(v)){discovered.add(v);parent.set(v,u);stack.push(v);frontier.add(v);ops++;snap('Discover node '+v,2)}}}result=[...visited]}
 else if(name==='Dijkstra'||name==='Bellman-Ford'||name==='A* Search'){if(name==='Dijkstra'||name==='A* Search'){if(edges.some(e=>+e.w<0))throw Error('Dijkstra/A* requires nonnegative weights')}dist.set(start,0);if(name==='Bellman-Ford'){for(let pass=0;pass<n-1;pass++){let changed=false;for(const u of ids){if(!Number.isFinite(dist.get(u)))continue;for(const e of adj.get(u)){ops++;current=u;frontier.add(e.to);if(dist.get(u)+e.w<dist.get(e.to)){dist.set(e.to,dist.get(u)+e.w);parent.set(e.to,u);changed=true;snap(`Relax ${u} → ${e.to}`,2,[e.to])}}}if(!changed)break}for(const u of ids)for(let e of adj.get(u))if(dist.get(u)+e.w<dist.get(e.to))throw Error('Negative weight cycle detected');result=[...dist.entries()].map(([id,d])=>({id,dist:d}));for(const id of ids)if(Number.isFinite(dist.get(id)))visited.add(id)}else{let minRatio=Infinity;for(const e of edges){let aa=nodes.find(v=>v.id===e.a),bb=nodes.find(v=>v.id===e.b);if(!aa||!bb)continue;let d=Math.hypot(aa.x-bb.x,aa.y-bb.y);if(d>0&&+e.w>=0)minRatio=Math.min(minRatio,(+e.w)/d)}if(!Number.isFinite(minRatio))minRatio=0;let remaining=new Set(ids);while(remaining.size){let u=null,best=Infinity;for(let id of remaining){let heuristic=0;if(name==='A* Search'&&idset.has(target)){let a=nodes.find(q=>q.id===id),b=nodes.find(q=>q.id===target);heuristic=Math.hypot(a.x-b.x,a.y-b.y)*minRatio}let score=dist.get(id)+heuristic;if(score<best){best=score;u=id}}if(u===null||!Number.isFinite(best))break;remaining.delete(u);visited.add(u);frontier.delete(u);current=u;ops++;snap(`Finalize node ${u}`,1);if(u===target)break;for(const e of adj.get(u)){if(!remaining.has(e.to))continue;ops++;if(dist.get(u)+e.w<dist.get(e.to)){dist.set(e.to,dist.get(u)+e.w);parent.set(e.to,u);frontier.add(e.to);snap(`Improve distance to ${e.to}`,2,[e.to])}}}result=[...dist.entries()].map(([id,d])=>({id,dist:d}))}}
 else if(name==='Topological Sort'){if(!directed)throw Error('Topological sort requires a directed graph');const deg=new Map(ids.map(id=>[id,0]));for(let e of edges)if(idset.has(e.a)&&idset.has(e.b))deg.set(e.b,deg.get(e.b)+1);let queue=ids.filter(id=>deg.get(id)===0);queue.forEach(id=>frontier.add(id));while(queue.length){let u=queue.shift();frontier.delete(u);visited.add(u);current=u;result.push(u);ops++;snap('Output node '+u,2);for(let e of adj.get(u)){deg.set(e.to,deg.get(e.to)-1);if(deg.get(e.to)===0){queue.push(e.to);frontier.add(e.to)}}}if(result.length!==n)throw Error('Graph contains a directed cycle')}
 else if(name==='Prim’s MST'||name==='Kruskal’s MST'){if(directed)throw Error('MST requires an undirected graph');if(name==='Kruskal’s MST'){let uf=new Map(ids.map(id=>[id,id]));function find(id){while(uf.get(id)!==id)id=uf.get(id);return id}for(let e of [...edges].sort((a,b)=>a.w-b.w)){ops++;current=e.a;if(find(e.a)!==find(e.b)){uf.set(find(e.a),find(e.b));visited.add(e.a);visited.add(e.b);result.push({...e});snap(`Accept edge ${e.a}—${e.b}`,2,[e.a,e.b])}else snap('Skip cycle edge',1,[e.a,e.b])}}else{let included=new Set([start]);visited.add(start);while(included.size<n){let best=null;for(let e of edges){let aa=included.has(e.a),bb=included.has(e.b);if(aa!==bb&&(!best||+e.w<+best.w))best=e;ops++}if(!best)break;result.push({...best});included.add(included.has(best.a)?best.b:best.a);visited.add(best.a);visited.add(best.b);current=best.a;snap(`Add minimum cut edge ${best.a}—${best.b}`,2,[best.a,best.b])}}}
 else throw Error('Unknown graph algorithm: '+name);
 if(parent.has(target)||start===target){let cursor=target,seen=new Set();while(cursor!==undefined&&!seen.has(cursor)){path.unshift(cursor);seen.add(cursor);cursor=parent.get(cursor)}}snap('Completed',3);return {steps,result,metrics:{visited:visited.size,ops},distances:Object.fromEntries(dist)}}
function runGrid(name,{cols,rows,walls=[],weights={},start=0,target=cols*rows-1}){const size=cols*rows,W=new Set(walls),cost=i=>Number(weights[i])||1;let seen=new Set(),frontier=new Set([start]),parents=new Map(),dist=new Map([[start,0]]),steps=[],ops=0,found=false;const snap=(desc,current,neighbors=[],line=1)=>steps.push({visited:[...seen],frontier:[...frontier],path:[],current,highlight:neighbors.slice(),desc,line,ops});const nei=u=>{let x=u%cols,y=Math.floor(u/cols),out=[];if(x>0)out.push(u-1);if(x<cols-1)out.push(u+1);if(y>0)out.push(u-cols);if(y<rows-1)out.push(u+cols);return out.filter(v=>!W.has(v))};if(W.has(start)||W.has(target))return {steps:[],result:[],metrics:{visited:0,ops:0},found:false};let queue=[start];snap('Start pathfinding',start);
 if(name==='BFS Pathfinding'||name==='DFS Pathfinding'){const discovered=new Set([start]);while(queue.length){let u=name==='BFS Pathfinding'?queue.shift():queue.pop();frontier.delete(u);if(seen.has(u))continue;seen.add(u);ops++;snap('Visit cell '+u,u);if(u===target){found=true;break}let neighbors=nei(u);for(let v of neighbors){if(!discovered.has(v)){discovered.add(v);parents.set(v,u);queue.push(v);frontier.add(v);ops++;snap('Discover cell '+v,u,[v],2)}}}}
 else {let remain=new Set(Array.from({length:size},(_,i)=>i).filter(i=>!W.has(i)));while(remain.size){let u=null,best=Infinity;for(let id of remain){let h=0;if(name==='A* Pathfinding'){let dx=Math.abs(id%cols-target%cols),dy=Math.abs(Math.floor(id/cols)-Math.floor(target/cols));h=dx+dy}let score=(dist.get(id)??Infinity)+h;if(score<best){best=score;u=id}}if(u===null||!Number.isFinite(best))break;remain.delete(u);seen.add(u);frontier.delete(u);ops++;snap('Explore cell '+u,u);if(u===target){found=true;break}for(let v of nei(u)){if(!remain.has(v))continue;let next=dist.get(u)+cost(v);if(next<(dist.get(v)??Infinity)){dist.set(v,next);parents.set(v,u);frontier.add(v);ops++;snap('Relax neighbor',u,[v],2)}}}}
 let path=[];if(found){let at=target;while(at!==undefined){path.unshift(at);at=parents.get(at)}}steps.push({visited:[...seen],frontier:[],path,current:target,desc:found?'Path found':'No path exists',line:3,ops});return{steps,result:path,found,metrics:{visited:seen.size,ops,pathCost:found&&name!=='DFS Pathfinding'&&name!=='BFS Pathfinding'?dist.get(target):path.length-1}}}
function nextDataStructure(name,data,op,value){const a=data.slice(),steps=[],mark=desc=>steps.push({values:a.slice(),desc});mark('Before operation');let message='';if(name==='Stack'){if(op==='Insert')a.push(value);else if(op==='Remove')message=a.length?'Popped '+a.pop():'Stack is empty';else message=a.length?'Top: '+a.at(-1):'Stack is empty'}else if(name==='Queue'){if(op==='Insert')a.push(value);else if(op==='Remove')message=a.length?'Dequeued '+a.shift():'Queue is empty';else message=a.length?'Front: '+a[0]:'Queue is empty'}else if(name==='Linked List'){if(op==='Insert')a.push(value);else if(op==='Remove'){let i=a.indexOf(value);if(i!==-1)a.splice(i,1);else message='Value not found'}else message=a.includes(value)?'Value found':'Value not found'}else if(name==='Binary Search Tree'){if(op==='Insert'){if(!a.includes(value))a.push(value)}else if(op==='Remove'){let i=a.indexOf(value);if(i!==-1)a.splice(i,1)}else message=a.includes(value)?'Node exists':'Node not found'}else if(name==='Min Heap'){if(op==='Insert'){a.push(value);let i=a.length-1;while(i>0){let p=Math.floor((i-1)/2);if(a[p]<=a[i])break;[a[p],a[i]]=[a[i],a[p]];i=p;mark('Sift up')}}else if(op==='Remove'){if(!a.length)message='Heap is empty';else{message='Extracted min: '+a[0];a[0]=a.at(-1);a.pop();let i=0;while(i<a.length){let l=2*i+1,r=l+1,b=i;if(l<a.length&&a[l]<a[b])b=l;if(r<a.length&&a[r]<a[b])b=r;if(b===i)break;[a[i],a[b]]=[a[b],a[i]];i=b;mark('Sift down')}}}else message=a.length?'Minimum: '+a[0]:'Heap is empty'}else if(name==='Hash Table'){if(op==='Insert'){if(!a.includes(value))a.push(value)}else if(op==='Remove'){let i=a.indexOf(value);if(i!==-1)a.splice(i,1)}else message=a.includes(value)?'Key exists':'Key not found'}mark(message||op+' completed');return {data:a,steps,message}}


/* SOURCE: js/engines/kinetic.js */

const KINETIC_PRESETS=['Gravity Fall','Magnetic Type','Repulsion','Elastic Type','Wave Motion','Explosion','Vortex','Liquid Type','Glitch Type','Typewriter','Orbit','Scatter & Reassemble'];
class KineticEngine{
 constructor(api){this.api=api;this.state={preset:4,gravity:0.32,friction:0.94,elasticity:0.055,force:1.2,radius:135,wind:0,rotation:1,color:'#eaeaea',background:'#080809',size:87,font:'Arial',text:'MAKE\nIT MOVE',layers:[],selected:0};this.glyphs=[];this.time=0;this.pointer={x:-999,y:-999,down:false,active:false};this.drag=null;this.initLayers();}
 initLayers(){if(!this.state.layers.length)this.state.layers=[{id:1,text:this.state.text,x:.5,y:.5,size:this.state.size,color:this.state.color,font:this.state.font}];}
 get active(){this.initLayers();return this.state.layers[Math.min(this.state.selected,this.state.layers.length-1)]}
 mount(){this.reset();this.api.hint('DRAG LETTERS · SELECT A PHYSICS PRESET · CHANGE THE TEXT');}
 unmount(){this.drag=null}
 resize(){this.reset()}
 reset(){const{ctx,w,h}=this.api;this.glyphs=[];this.time=0;if(!w||!h)return;for(let j=0;j<this.state.layers.length;j++){let l=this.state.layers[j];let lines=String(l.text||' ').split('\n');let size=clamp(+l.size||80,12,200);ctx.font=`900 ${size}px ${l.font||'Arial'}`;let dy=size*1.04;let max=lines.length;lines.forEach((line,k)=>{const chars=Array.from(line);const widths=chars.map(c=>ctx.measureText(c).width+size*.025);let sum=widths.reduce((a,b)=>a+b,0);let start=w*clamp(l.x,0,1)-sum/2;let base=h*clamp(l.y,0,1)+(k-(max-1)/2)*dy+size*.33;chars.forEach((ch,i)=>{let width=widths[i];this.glyphs.push({ch,x:start+width/2,y:base,hx:start+width/2,hy:base,vx:rand(-2,2),vy:rand(-2,2),rot:0,vr:0,s:size,w:width,layer:j,seed:rand(-10,10),sc:1});start+=width})})}if(this.state.preset===0||this.state.preset===5){this.glyphs.forEach(g=>{g.y=this.state.preset===0?-rand(50,h):g.hy;g.vx=rand(-1,1);g.vy=rand(-1,0);if(this.state.preset===5){let a=Math.atan2(g.hy-h/2,g.hx-w/2)+rand(-.5,.5);g.vx=Math.cos(a)*rand(3,10);g.vy=Math.sin(a)*rand(3,10)}})}if(this.state.preset===11)this.glyphs.forEach(g=>{g.x=g.hx+rand(-w*.55,w*.55);g.y=g.hy+rand(-h*.45,h*.45)})}
 render(dt,ctx,w,h){const s=this.state;let rate=clamp(dt*60,0,2.5);this.time+=dt;ctx.fillStyle=s.background;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#ffffff0b';ctx.lineWidth=1;for(let x=35;x<w;x+=54){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let y=38;y<h;y+=54){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
 for(let i=0;i<this.glyphs.length;i++){let g=this.glyphs[i];const l=s.layers[g.layer]||this.active;let p=s.preset,t=this.time;let targetX=g.hx,targetY=g.hy,fx=0,fy=0;g.sc=1;if(p===0){fy+=s.gravity*1.7;fx+=s.wind*.16;}else if(p===1||p===2){let dx=this.pointer.x-g.x,dy=this.pointer.y-g.y,d=Math.hypot(dx,dy);if(d<s.radius&&d>1){let f=(1-d/s.radius)*s.force*1.6*(p===2?-1:1);fx+=dx/d*f;fy+=dy/d*f}fx+=(g.hx-g.x)*s.elasticity*.2;fy+=(g.hy-g.y)*s.elasticity*.2}else if(p===3){let dx=this.pointer.x-g.hx,dy=this.pointer.y-g.hy,d=Math.hypot(dx,dy);if(d<s.radius&&d>1){targetX+=dx*.36;targetY+=dy*.36;g.sc=1+clamp((s.radius-d)/s.radius*.5,0,.5)}}else if(p===4){targetY+=Math.sin(t*2+g.hx*.013)*14*s.force;targetX+=Math.sin(t*1.7+g.seed)*3.5}else if(p===5){fx+=s.wind*.08;fy+=s.gravity*.09}else if(p===6){let a=t*(.6+s.force*.36)+g.seed,dist=32+(i%9)*7;targetX=g.hx+Math.cos(a)*dist;targetY=g.hy+Math.sin(a)*dist*.75}else if(p===7){targetY+=Math.sin(t*2+g.hx*.017)*24*s.force;targetX+=Math.cos(t*1.4+g.hy*.025)*20;g.sc=1+.11*Math.sin(t*3+g.seed)}else if(p===8){targetX+=Math.sin(t*24+g.seed*9)*rand(0,2)*s.force;targetY+=Math.sin(t*17+i)*3*s.force}else if(p===9){const count=this.glyphs.filter(q=>q.layer===g.layer).length;if(i>Math.floor((t*9)%Math.max(1,count+12))){continue}}else if(p===10){let a=t*1.4+i*.4,dist=13+(i%7)*6;targetX+=Math.cos(a)*dist*s.force;targetY+=Math.sin(a)*dist*s.force}else if(p===11){targetX=g.hx;targetY=g.hy}
 if(this.drag===g){g.x=this.pointer.x;g.y=this.pointer.y;g.vx=0;g.vy=0}else if([0,1,2,5,11].includes(p)){let spring=p===11?s.elasticity*.7:p===5?.004:0;fx+=(targetX-g.x)*spring;fy+=(targetY-g.y)*spring;g.vx=(g.vx+fx*rate)*Math.pow(s.friction,rate);g.vy=(g.vy+fy*rate)*Math.pow(s.friction,rate);g.x+=g.vx*rate;g.y+=g.vy*rate;if(g.y>h-g.s*.24){g.y=h-g.s*.24;g.vy*=-.62;g.vx*=.92}if(g.y<g.s*.67&&g.vy<0){g.y=g.s*.67;g.vy*=-.5}if(g.x> w-g.w*.5||g.x<g.w*.5){g.x=clamp(g.x,g.w*.5,w-g.w*.5);g.vx*=-.6}}else{g.x+=(targetX-g.x)*clamp(.2*rate,0,1);g.y+=(targetY-g.y)*clamp(.2*rate,0,1)}
 ctx.save();ctx.translate(g.x,g.y);let rot=p===6?Math.sin(t+g.seed)*.12:p===5?g.vx*.025:0;ctx.rotate(rot*s.rotation);ctx.scale(g.sc,g.sc);ctx.fillStyle=l.color;ctx.textBaseline='alphabetic';ctx.textAlign='center';ctx.font=`900 ${g.s}px ${l.font||'Arial'}`;if(p===8&&Math.random()<.15){ctx.fillStyle='#49f7ff';ctx.fillText(g.ch,rand(-5,5),rand(-3,3));ctx.fillStyle=l.color}ctx.fillText(g.ch,0,0);ctx.restore()}
 ctx.font="10px monospace";ctx.fillStyle='#ffffff42';ctx.fillText(`${this.glyphs.length} GLYPHS / ${KINETIC_PRESETS[s.preset].toUpperCase()}`,22,h-42)}
 pointerDown(x,y){this.pointer={x,y,down:true,active:true};let nearest=null,d=Infinity;for(const g of this.glyphs){let dd=Math.hypot(g.x-x,(g.y-g.s*.35)-y);if(dd<Math.max(g.s*.66,25)&&dd<d){nearest=g;d=dd}}this.drag=nearest;return !!nearest}
 pointerMove(x,y){this.pointer.x=x;this.pointer.y=y;this.pointer.active=true}
 pointerUp(){this.pointer.down=false;this.drag=null}
 setSetting(k,v){if(k==='preset')v=Number(v);if(['size','gravity','friction','elasticity','force','radius','wind','rotation'].includes(k))v=Number(v);this.state[k]=v;if(['size','text','color','font'].includes(k)){this.active[k]=v;this.reset()}if(k==='preset')this.reset();this.api.requestControls()}
 controls(){let s=this.state;return controlSection('TEXT CONTENT',`<div class="field"><label class="field-label" for="kinText">YOUR TEXT (MULTILINE)</label><textarea id="kinText">${esc(this.active.text)}</textarea></div>`+`<div class="button-row">${button('kinAdd','+ ADD TEXT LAYER')}${button('kinDelete','REMOVE LAYER')}</div>`+select('kinLayer','SELECTED LAYER',s.layers.map((l,i)=>[String(i),`LAYER ${i+1} · ${l.text.slice(0,14)}`]),String(s.selected))+range('kinSize','Font size',this.active.size,22,160,1,'px')+select('kinFont','Typeface',['Arial','Georgia','Impact','Courier New','Trebuchet MS'],this.active.font)+`<div class="field"><label class="field-label">Text color</label><input id="kinColor" type="color" value="${this.active.color}"></div>`)+controlSection('ANIMATION MODE',`<div class="chip-list">${KINETIC_PRESETS.map((p,i)=>`<button class="chip ${s.preset===i?'active':''}" data-kin-preset="${i}">${esc(p)}</button>`).join('')}</div>`)+controlSection('PHYSICS & INTERACTION',range('kinGravity','Gravity',s.gravity,0,2,.05)+range('kinFriction','Friction',s.friction,.75,1,.01)+range('kinElasticity','Elasticity',s.elasticity,.005,.2,.005)+range('kinForce','Force strength',s.force,0,3,.1)+range('kinRadius','Pointer radius',s.radius,20,300,1,'px')+range('kinWind','Wind',s.wind,-3,3,.1)+range('kinRotation','Rotation',s.rotation,0,3,.1))+controlSection('CANVAS',`<div class="field"><label class="field-label">Background color</label><input id="kinBg" type="color" value="${s.background}"></div>`+`<div class="button-row">${button('kinReassemble','REASSEMBLE')}${button('kinRecording','RECORD 5s')}</div><p class="help-text">Drag any glyph. Effects respond to the cursor in real time.</p>`)}
 bind(root){const set=(id,k,parser=v=>v,refresh=false)=>{const el=root.querySelector('#'+id);if(!el)return;el.addEventListener('input',()=>{let v=parser(el.value);this.state[k]=v;if(k==='size'||k==='color'||k==='font'||k==='text'){this.active[k]=v;this.reset()}if(refresh){this.api.requestControls()}else{let d=root.querySelector('#'+id+'Val');if(d)d.textContent=(typeof v==='number'?v.toFixed(el.step<1?2:0):v)+(el.dataset.suffix||'')}})};
 for(let [id,key] of [['kinSize','size'],['kinGravity','gravity'],['kinFriction','friction'],['kinElasticity','elasticity'],['kinForce','force'],['kinRadius','radius'],['kinWind','wind'],['kinRotation','rotation']])set(id,key,Number);set('kinColor','color');set('kinBg','background');set('kinFont','font');root.querySelector('#kinText')?.addEventListener('change',e=>{this.active.text=e.target.value.replace(/\s*⏎\s*/g,'\n');this.reset()});root.querySelectorAll('[data-kin-preset]').forEach(b=>b.onclick=()=>this.setSetting('preset',b.dataset.kinPreset));root.querySelector('#kinReassemble').onclick=()=>this.reset();root.querySelector('#kinAdd').onclick=()=>{this.state.layers.push({id:Date.now(),text:'NEW TEXT',x:.5,y:.7,size:46,font:'Arial',color:'#ffffff'});this.state.selected=this.state.layers.length-1;this.reset();this.api.requestControls()};root.querySelector('#kinDelete').onclick=()=>{if(this.state.layers.length>1){this.state.layers.splice(this.state.selected,1);this.state.selected=0;this.reset();this.api.requestControls()}};root.querySelector('#kinLayer').onchange=e=>{this.state.selected=+e.target.value;this.api.requestControls()};root.querySelector('#kinRecording').onclick=()=>this.api.record()}
 getState(){return JSON.parse(JSON.stringify(this.state))}
 loadState(state){this.state={...this.state,...state};this.initLayers();this.reset();this.api.requestControls()}
}


/* SOURCE: js/engines/particles.js */

const PARTICLE_PRESETS=['Galaxy','Fireworks','Snowfall','Rainfall','Smoke','Fire','Magnetic Field','Gravitational Orbit','Particle Fountain','Flow Field','Particle Explosion','Cursor Swarm'];
const PARTICLE_TOOLS=['Attract','Repel','Vortex','Paint','Erase','Move Emitter'];
class ParticleEngine{
 constructor(api){this.api=api;this.state={preset:0,count:1200,rate:100,lifetime:8,speed:1,gravity:.2,drag:.995,wind:0,strength:1,radius:125,size:2,opacity:.88,trail:.18,palette:0,background:'#08090c',quality:'High',tool:'Attract',emitters:[{id:1,x:.5,y:.5,rate:90,spread:1,speed:1}],selectedEmitter:0};this.particles=[];this.pointer={x:-999,y:-999,down:false,moved:false};this.time=0;this.acc=0;this.strokes=[];this.lastStroke=null;this.lastPos=null;this.recentPositions=[];this.spawnAcc=[];this.recycleIndex=0;this.dragEmitter=-1}
 mount(){this.reset();this.api.hint('MOVE YOUR CURSOR TO SHAPE PARTICLE FORCES · CLICK TO PAINT');}
 unmount(){this.dragEmitter=-1;this.pointer.down=false}
 resize(){this.reset()}
 get budget(){return Math.min(this.state.count,{Low:450,Medium:1100,High:2800,Ultra:5500}[this.state.quality]||1200)}
 reset(){this.particles=[];this.time=0;this.acc=0;this.spawnAcc=[];this.recycleIndex=0;const {w,h}=this.api;if(!w||!h)return;let p=this.state.preset;let n=this.budget;for(let i=0;i<n;i++)this.particles.push(this.newParticle(w,h,p,true));}
 newParticle(w,h,p,initial=false,px=null,py=null,emitter=null){let cx=w*.5,cy=h*.5,x=cx,y=cy,vx=0,vy=0,age=initial?rand(0,this.state.lifetime):0,ang=rand(0,Math.PI*2),r=rand(5,Math.min(w,h)*.42),s=this.state.speed,life=this.state.lifetime;
 if(p===0){x=cx+Math.cos(ang)*r;y=cy+Math.sin(ang)*r*.65;vx=-Math.sin(ang)*.4;vy=Math.cos(ang)*.4;life=100}else if(p===1){x=rand(0,w);y=rand(0,h);vx=Math.cos(ang)*rand(.5,4);vy=Math.sin(ang)*rand(.5,4);life=rand(2,5)}else if(p===2){x=rand(0,w);y=rand(-h*.2,h);vx=rand(-.3,.3);vy=rand(.2,1.1);life=100}else if(p===3){x=rand(0,w);y=rand(-h,h);vx=rand(-.3,.3);vy=rand(4,7);life=100}else if(p===4){x=rand(0,w);y=rand(h*.7,h);vx=rand(-.4,.4);vy=-rand(.3,1.2);life=rand(4,9)}else if(p===5){x=cx+rand(-w*.1,w*.1);y=h*.8;vx=rand(-1,1);vy=-rand(1,4);life=rand(1.4,3)}else if(p===6){x=rand(0,w);y=rand(0,h);vx=rand(-.4,.4);vy=rand(-.4,.4);life=100}else if(p===7){x=cx+Math.cos(ang)*r;y=cy+Math.sin(ang)*r;vx=-Math.sin(ang)*1.5;vy=Math.cos(ang)*1.5;life=100}else if(p===8){const em=emitter||this.state.emitters[Math.floor(rand(0,this.state.emitters.length))]||{x:.5,y:.7,spread:1,speed:1};x=em.x*w+rand(-8,8);y=em.y*h;vx=rand(-1.5,1.5)*em.spread;vy=-rand(1.8,4.3)*em.speed;life=rand(2,5)}else if(p===9){x=rand(0,w);y=rand(0,h);vx=rand(-1,1);vy=rand(-1,1);life=100}else if(p===10){x=cx;y=cy;vx=Math.cos(ang)*rand(.5,7);vy=Math.sin(ang)*rand(.5,7);life=rand(2,5)}else{ x=rand(0,w);y=rand(0,h);vx=rand(-1,1);vy=rand(-1,1);life=100}
 if(px!==null){x=px;y=py;vx=Math.cos(ang)*rand(.5,2.5);vy=Math.sin(ang)*rand(.5,2.5);life=rand(2,7)}return {x,y,vx:vx*s,vy:vy*s,age,life,size:rand(.45,1.65),col:Math.floor(rand(0,4)),spin:ang,seed:rand(-10,10)}}
 render(dt,ctx,w,h){let s=this.state,rate=clamp(dt*60,0,2);this.time+=dt;ctx.fillStyle=`rgba(${parseInt(s.background.slice(1,3),16)},${parseInt(s.background.slice(3,5),16)},${parseInt(s.background.slice(5,7),16)},${clamp(s.trail,0.02,1)})`;ctx.fillRect(0,0,w,h);if(s.trail>=.99){ctx.fillStyle=s.background;ctx.fillRect(0,0,w,h)}
 let colors=palettes[s.palette%palettes.length],p=s.preset;let cx=w/2,cy=h/2;
 // Each fountain emitter has a real birth rate and independent spawn position.
 if(p===8 && dt>0 && this.particles.length){
   s.emitters.forEach((em,i)=>{
     this.spawnAcc[i]=(this.spawnAcc[i]||0)+Math.max(1,em.rate||1)*dt;
     let born=Math.min(Math.floor(this.spawnAcc[i]),Math.max(1,Math.ceil(this.budget*.2)));
     this.spawnAcc[i]-=born;
     for(let j=0;j<born;j++){
       const slot=(this.recycleIndex++)%this.particles.length;
       this.particles[slot]=this.newParticle(w,h,p,false,null,null,em);
     }
   });
 }

 for(let i=this.particles.length-1;i>=0;i--){let a=this.particles[i];a.age+=dt;let fx=s.wind*.025,fy=0;if(p===0||p===7){let dx=a.x-cx,dy=a.y-cy,d=Math.max(20,Math.hypot(dx,dy));let attraction=(p===7?2.4:.35)*s.strength;fx-=dx/d*attraction;fy-=dy/d*attraction;fx+=-dy/d*(p===7?1.3:.5);fy+=dx/d*(p===7?1.3:.5)}else if(p===1){fy+=.015*s.gravity;fx+=Math.sin(a.seed+this.time*.8)*.015}else if(p===2){fy+=.008;fx+=Math.sin(this.time+a.seed)*.03}else if(p===3){fy+=.04;fx+=s.wind*.03}else if(p===4){fy-=.015;fx+=Math.sin(a.y*.02+this.time+a.seed)*.04}else if(p===5){fy-=.04;fx+=Math.sin(this.time*4+a.seed)*.13}else if(p===6){let dx=a.x-cx,dy=a.y-cy,d=Math.max(20,Math.hypot(dx,dy));fx+=-dy/d*.09*s.strength;fy+=dx/d*.09*s.strength}else if(p===8){fy+=.07+s.gravity*.06}else if(p===9){let z=Math.sin(a.x*.008+this.time*.27)+Math.cos(a.y*.013-this.time*.2)+Math.sin((a.x+a.y)*.005);fx+=Math.cos(z*Math.PI)*.1*s.strength;fy+=Math.sin(z*Math.PI)*.1*s.strength}else if(p===10){fy+=s.gravity*.03}else if(p===11){let dx=this.pointer.x-a.x,dy=this.pointer.y-a.y,d=Math.max(15,Math.hypot(dx,dy));fx+=dx/d*.3;fy+=dy/d*.3}
 let dx=this.pointer.x-a.x,dy=this.pointer.y-a.y,d=Math.hypot(dx,dy);if(d<s.radius&&d>3){let f=(1-d/s.radius)*s.strength*.65,tool=s.tool;if(tool==='Attract'){fx+=dx/d*f;fy+=dy/d*f}else if(tool==='Repel'){fx-=dx/d*f;fy-=dy/d*f}else if(tool==='Vortex'){fx+=-dy/d*f;fy+=dx/d*f}}
 a.vx=(a.vx+fx*rate)*Math.pow(s.drag,rate);a.vy=(a.vy+fy*rate)*Math.pow(s.drag,rate);let maxSpeed=7*s.speed;a.vx=clamp(a.vx,-maxSpeed,maxSpeed);a.vy=clamp(a.vy,-maxSpeed,maxSpeed);a.x+=a.vx*rate;a.y+=a.vy*rate;
 if(s.tool==='Erase'&&this.pointer.down&&d<s.radius*.45){this.particles.splice(i,1);continue}
 if(a.age>a.life||a.x< -80||a.x>w+80||a.y< -90||a.y>h+90){this.particles[i]=this.newParticle(w,h,p);continue}
 let alpha=s.opacity*clamp((a.life-a.age)/Math.min(a.life,.9),0,1),sz=Math.max(.55,a.size*s.size);ctx.globalAlpha=alpha;ctx.fillStyle=colors[a.col];ctx.beginPath();ctx.arc(a.x,a.y,sz,0,6.2832);ctx.fill();}
 ctx.globalAlpha=1;
 if(this.pointer.down&&s.tool==='Paint'&&dt>0){
   // Replace existing particles rather than waiting for free slots: painting works at full budget.
   const amount=Math.min(28,Math.max(3,Math.round(6*s.strength)));
   for(let i=0;i<amount;i++){
     const next=this.newParticle(w,h,p,false,this.pointer.x,this.pointer.y);
     if(this.particles.length<this.budget)this.particles.push(next);
     else if(this.particles.length)this.particles[(this.recycleIndex++)%this.particles.length]=next;
   }
 }
 while(this.particles.length<this.budget&&s.tool!=='Erase'&&this.particles.length<this.budget){this.particles.push(this.newParticle(w,h,p))}
 if(this.pointer.x>=0&&this.pointer.x<=w&&this.pointer.y>=0&&this.pointer.y<=h){ctx.lineWidth=1;ctx.strokeStyle='#f1f1f13c';ctx.setLineDash([3,6]);ctx.beginPath();ctx.arc(this.pointer.x,this.pointer.y,s.radius*((s.tool==='Paint'||s.tool==='Erase')?.45:1),0,Math.PI*2);ctx.stroke();ctx.setLineDash([])}if(p===8){
   s.emitters.forEach((em,i)=>{
     const ex=em.x*w,ey=em.y*h;
     ctx.strokeStyle=i===s.selectedEmitter?'#f2f2ee':'#ffffff80';ctx.lineWidth=i===s.selectedEmitter?2:1;
     ctx.beginPath();ctx.arc(ex,ey,i===s.selectedEmitter?12:9,0,Math.PI*2);ctx.stroke();
     ctx.beginPath();ctx.moveTo(ex-15,ey);ctx.lineTo(ex+15,ey);ctx.moveTo(ex,ey-15);ctx.lineTo(ex,ey+15);ctx.stroke();
     ctx.fillStyle='#ffffffbb';ctx.font='10px monospace';ctx.fillText('E'+(i+1),ex+16,ey-8);
   });
 }
 ctx.fillStyle='#ffffff77';ctx.font='10px monospace';ctx.fillText(`${this.particles.length} ACTIVE / ${PARTICLE_PRESETS[p].toUpperCase()}`,20,h-39)}
 pointerDown(x,y){
   this.pointer.x=x;this.pointer.y=y;this.pointer.down=true;
   if(this.state.tool==='Move Emitter'){
     const sources=this.state.emitters;
     const index=sources.findIndex(em=>Math.hypot(em.x*this.api.w-x,em.y*this.api.h-y)<30);
     if(index>=0){this.dragEmitter=index;this.state.selectedEmitter=index}
     else this.dragEmitter=-1;
   }
   if(this.state.tool==='Paint')this.strokes.push({x,y});
   return true;
 }
 pointerMove(x,y){
   this.pointer.x=x;this.pointer.y=y;
   if(this.dragEmitter>=0){
     const em=this.state.emitters[this.dragEmitter];
     if(em){em.x=clamp(x/Math.max(1,this.api.w),0,1);em.y=clamp(y/Math.max(1,this.api.h),0,1)}
   }
 }
 pointerUp(){this.pointer.down=false;if(this.dragEmitter>=0){this.dragEmitter=-1;this.api.requestControls()}}
 controls(){const s=this.state;return controlSection('SIMULATION',select('parPreset','Simulation preset',PARTICLE_PRESETS.map((p,i)=>[String(i),p]),String(s.preset))+select('parQuality','Quality', ['Low','Medium','High','Ultra'],s.quality)+range('parCount','Particle budget',s.count,100,5000,100)+range('parSpeed','Speed',s.speed,.2,3,.1)+range('parSize','Particle size',s.size,.5,5,.1)+range('parOpacity','Opacity',s.opacity,.1,1,.05)+range('parTrail','Trail fade',s.trail,.03,1,.01))+controlSection('INTERACTION',`<div class="chip-list">${PARTICLE_TOOLS.map(t=>`<button data-par-tool="${t}" class="chip ${s.tool===t?'active':''}">${t.toUpperCase()}</button>`).join('')}</div>`+range('parRadius','Brush radius',s.radius,15,300,1,'px')+range('parStrength','Force strength',s.strength,.1,4,.1))+controlSection('FORCES',range('parGravity','Gravity',s.gravity,0,3,.1)+range('parWind','Wind direction',s.wind,-5,5,.1)+range('parDrag','Drag',s.drag,.90,1,.005))+controlSection('EMITTERS',`<div class="button-row">${button('parAdd','+ ADD EMITTER')}${button('parRemove','REMOVE')}</div>`+select('parEmitter','Selected emitter',s.emitters.map((e,i)=>[String(i),'EMITTER '+(i+1)]),String(s.selectedEmitter))+range('parRate','Spawn rate',s.emitters[s.selectedEmitter]?.rate||50,1,300,1)+range('parSpread','Spread',s.emitters[s.selectedEmitter]?.spread||1,.1,4,.1)+range('parEmitterX','Emitter X',(s.emitters[s.selectedEmitter]?.x||.5)*100,0,100,1,'%')+range('parEmitterY','Emitter Y',(s.emitters[s.selectedEmitter]?.y||.7)*100,0,100,1,'%')+`<p class="help-text">For the fountain preset, an emitter determines the source position.</p>`)+controlSection('COLOR & EXPORT',`<div class="chip-list">${palettes.map((p,i)=>`<button class="chip ${s.palette===i?'active':''}" data-par-palette="${i}" aria-label="Palette ${i+1}"><span class="palette-row">${p.map(c=>`<span class="palette-swatch" style="background:${c}"></span>`).join('')}</span></button>`).join('')}</div>`+`<div class="field"><label class="field-label">Background</label><input id="parBg" type="color" value="${s.background}"></div>`+`<div class="button-row">${button('parReset','RESEED PARTICLES')}${button('parRec','RECORD 5s')}${button('parClear','CLEAR PAINT')}</div>`)}
 bind(root){const map={parCount:'count',parSpeed:'speed',parSize:'size',parOpacity:'opacity',parTrail:'trail',parRadius:'radius',parStrength:'strength',parGravity:'gravity',parWind:'wind',parDrag:'drag'};for(let [id,key] of Object.entries(map)){let el=root.querySelector('#'+id);el.oninput=()=>{this.state[key]=+el.value;let label=root.querySelector('#'+id+'Val');if(label)label.textContent=el.value+(el.dataset.suffix||'');if(id==='parCount')this.reset()}}root.querySelector('#parPreset').onchange=e=>{this.state.preset=+e.target.value;this.reset()};root.querySelector('#parQuality').onchange=e=>{this.state.quality=e.target.value;this.reset()};root.querySelectorAll('[data-par-tool]').forEach(el=>el.onclick=()=>{this.state.tool=el.dataset.parTool;this.api.requestControls()});root.querySelectorAll('[data-par-palette]').forEach(el=>el.onclick=()=>{this.state.palette=+el.dataset.parPalette;this.api.requestControls()});root.querySelector('#parBg').oninput=e=>{this.state.background=e.target.value;this.reset()};root.querySelector('#parAdd').onclick=()=>{this.state.emitters.push({id:Date.now(),x:rand(.2,.8),y:.7,rate:90,spread:1,speed:1});this.state.selectedEmitter=this.state.emitters.length-1;this.api.requestControls()};root.querySelector('#parRemove').onclick=()=>{if(this.state.emitters.length>1){this.state.emitters.splice(this.state.selectedEmitter,1);this.state.selectedEmitter=0;this.api.requestControls()}};root.querySelector('#parEmitter').onchange=e=>{this.state.selectedEmitter=+e.target.value;this.api.requestControls()};root.querySelector('#parRate').oninput=e=>{this.state.emitters[this.state.selectedEmitter].rate=+e.target.value};root.querySelector('#parSpread').oninput=e=>{this.state.emitters[this.state.selectedEmitter].spread=+e.target.value};
 for(const [id,key] of [['parEmitterX','x'],['parEmitterY','y']]){
   let input=root.querySelector('#'+id);
   if(input)input.oninput=e=>{
     this.state.emitters[this.state.selectedEmitter][key]=+e.target.value/100;
     let label=root.querySelector('#'+id+'Val');if(label)label.textContent=e.target.value+'%';
   };
 }root.querySelector('#parReset').onclick=()=>this.reset();root.querySelector('#parRec').onclick=()=>this.api.record();root.querySelector('#parClear').onclick=()=>{this.strokes=[];this.reset()}}
 getState(){return JSON.parse(JSON.stringify(this.state))}
 loadState(state){this.state={...this.state,...state};this.state.emitters=this.state.emitters?.length?this.state.emitters:[{id:1,x:.5,y:.5,rate:90,spread:1,speed:1}];this.reset();this.api.requestControls()}
}


/* SOURCE: js/engines/posters.js */

const POSTER_STYLES=['Swiss International','Brutalist Typography','Japanese Editorial','Bauhaus','Y2K','Grunge','Minimalist','Maximalist','Retro Futurism','Pixel Art','Experimental Typography','Geometric Abstraction','Monochrome Editorial','Riso Print','Dirty Gradient'];
const STYLE_COLORS=[['#edece5','#141414','#ed3324','#ffdb35'],['#ddff54','#101010','#fa472c','#ffffff'],['#f1eee4','#101010','#a52e2e','#cfc3a6'],['#f5e7cb','#22201e','#ff3226','#164ca1'],['#19113e','#feeffe','#e95efb','#46e0fc'],['#d0ccbd','#252321','#dd553d','#777768'],['#eeeae1','#101010','#c14b31','#ddcfa8'],['#ea4534','#171717','#ffff67','#71c8c1'],['#101d32','#e9effe','#e68b42','#38b8cf'],['#171717','#f6e0a7','#97f368','#ed447d'],['#efe6d1','#121212','#e54d37','#1c6ea4'],['#ffe9c5','#101010','#f85e2a','#5f86c5'],['#f3f3ee','#191919','#a8a8a8','#d6d6d6'],['#efe3d9','#2a2555','#f74d45','#56b3aa'],['#14091e','#f6aee8','#ffd366','#4fe2da']];
const FORMATS=[['1:1','1:1 · Square'],['4:5','4:5 · Portrait'],['16:9','16:9 · Landscape'],['9:16','9:16 · Story'],['A4','A4 · Portrait'],['A3','A3 · Portrait']];
class PosterEngine{
 constructor(api){this.api=api;this.state={style:0,format:'4:5',seed:2026,title:'BEYOND\nTHE FRAME',subtitle:'NEW FORMS / NEW IDEAS',foot:'MOTION LAB      /      2026',palette:0,customW:1080,customH:1350,locked:{layout:false,color:false,typography:false,image:false},layers:[],selected:0};this.history=[];this.future=[];this.stage={x:0,y:0,w:0,h:0};this.drag=null;this.init()}
 init(){if(!this.state.layers.length){this.state.layers=[{id:1,type:'text',name:'MAIN TITLE',text:this.state.title,x:.085,y:.25,w:.83,size:74,color:null,rot:0,font:'Arial',weight:900,align:'left',opacity:1},{id:2,type:'text',name:'SUBTITLE',text:this.state.subtitle,x:.09,y:.77,w:.85,size:24,color:null,rot:0,font:'Arial',weight:700,align:'left',opacity:1},{id:3,type:'text',name:'FOOTER',text:this.state.foot,x:.09,y:.925,w:.85,size:13,color:null,rot:0,font:'Courier New',weight:500,align:'left',opacity:1}]}}
 mount(){this.api.hint('DRAG ELEMENTS ON THE POSTER · REGENERATE WITH A NEW SEED');}
 unmount(){}
 resize(){}
 get formatRatio(){if(this.state.format==='1:1')return 1;if(this.state.format==='16:9')return 16/9;if(this.state.format==='9:16')return 9/16;if(this.state.format==='A4'||this.state.format==='A3')return 1/Math.sqrt(2);return this.state.customW&&this.state.format==='CUSTOM'?this.state.customW/this.state.customH:.8}
 get selected(){return this.state.layers[clamp(this.state.selected,0,this.state.layers.length-1)]}
 remember(){this.history.push(JSON.stringify(this.state));if(this.history.length>50)this.history.shift();this.future=[]}
 undo(){if(!this.history.length)return;this.future.push(JSON.stringify(this.state));this.state=JSON.parse(this.history.pop());this.hydrateImages();this.api.requestControls()}
 redo(){if(!this.future.length)return;this.history.push(JSON.stringify(this.state));this.state=JSON.parse(this.future.pop());this.hydrateImages();this.api.requestControls()}
 generate(){this.remember();const s=this.state,r=seeded(s.seed);const style=s.style;const primary=s.layers[0];if(!s.locked.layout){let y=[.22,.17,.21,.27,.19,.23,.43,.22,.35,.24,.20,.29,.30,.15,.25][style];for(let i=0;i<s.layers.length;i++){let l=s.layers[i];if(l.type==='text'){l.x=style%4===0?.09:style%4===1?.04:.07+r()*.06;l.y=i===0?y:i===1?.75+r()*.07:.92;l.rot=style===10?(r()-.5)*12:0}}}if(!s.locked.typography){primary.size=style===1?94:style===6?58:style===7?85:style===10?90:72+Math.floor(r()*16)}if(!s.locked.color)s.palette=style%palettes.length;this.api.requestControls()}
 drawPoster(ctx,x,y,w,h){const s=this.state,style=s.style,[bg,ink,accent,secondary]=STYLE_COLORS[style];const rs=seeded(s.seed);ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);const lw=Math.max(.7,w/470);
 function rectangle(xx,yy,ww,hh,co=accent){ctx.fillStyle=co;ctx.fillRect(xx*w,yy*h,ww*w,hh*h)}function line(x1,y1,x2,y2,co=ink,th=2){ctx.beginPath();ctx.strokeStyle=co;ctx.lineWidth=th*lw;ctx.moveTo(x1*w,y1*h);ctx.lineTo(x2*w,y2*h);ctx.stroke()}function circle(xx,yy,rr,co=accent){ctx.beginPath();ctx.arc(xx*w,yy*h,rr*w,0,Math.PI*2);ctx.fillStyle=co;ctx.fill()}
 if(style===0){rectangle(.075,.075,.85,.013,ink);rectangle(.075,.12,.04,.07,accent);for(let i=0;i<7;i++)line(.1+i*.13,.13,.1+i*.13,.89,'#00000010',1);rectangle(.075,.85,.85,.004,ink);circle(.87,.69,.1,accent)}
 if(style===1){rectangle(.015,.035,.97,.018,ink);for(let i=0;i<7;i++)rectangle(-.1+i*.2,.06,.1,.78,i%2?accent:ink);rectangle(.04,.09,.90,.7,bg);rectangle(.05,.80,.90,.14,ink);circle(.83,.69,.17,accent)}
 if(style===2){rectangle(.08,.09,.84,.003,ink);for(let i=0;i<9;i++)line(.77+i*.019,.12,.77+i*.019,.72,'#22222224',.8);circle(.70,.65,.19,accent);rectangle(.12,.65,.35,.003,ink);rectangle(.08,.88,.84,.003,ink)}
 if(style===3){circle(.70,.3,.27,accent);rectangle(.08,.08,.2,.34,ink);rectangle(.52,.55,.42,.07,secondary);for(let i=0;i<10;i++)line(.55+i*.028,.74,.82+i*.017,.90,ink,1.5)}
 if(style===4){let grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#381a9e');grad.addColorStop(.55,'#ff51aa');grad.addColorStop(1,'#24d9d6');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);for(let i=0;i<15;i++){ctx.beginPath();ctx.ellipse(rs()*w,rs()*h,rs()*w*.25,rs()*h*.14,rs()*3,0,Math.PI*2);ctx.strokeStyle='#ffffff5b';ctx.lineWidth=2*lw;ctx.stroke()}rectangle(.055,.87,.89,.007,secondary)}
 if(style===5){for(let i=0;i<360;i++){ctx.fillStyle=rs()>.5?'#31292711':'#ad4b2a20';let xx=rs()*w,yy=rs()*h;ctx.fillRect(xx,yy,rs()*w*.1,rs()*h*.015)}rectangle(.04,.10,.9,.018,accent);for(let i=0;i<12;i++)line(rs(),rs(),rs(),rs(),ink,.3+rs()*4)}
 if(style===6){rectangle(.08,.08,.84,.003,ink);circle(.79,.76,.085,accent);rectangle(.08,.90,.84,.003,ink)}
 if(style===7){for(let i=0;i<22;i++){let size=.04+rs()*.17;rs()>.5?circle(rs(),rs(),size,[ink,accent,secondary][i%3]):rectangle(rs()-.05,rs(),size,size,[ink,accent,secondary][i%3])}rectangle(.045,.17,.91,.4,bg)}
 if(style===8){let gr=ctx.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#100d26');gr.addColorStop(1,'#193b56');ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#4fe4fd70';for(let i=0;i<14;i++)line(.05,.6+i*.03,.95,.6+i*.03,'#50d9f577',1);for(let i=0;i<20;i++)line(.5,.54,rs()*2-.5,1,'#30ebf544',1);circle(.78,.25,.18,accent)}
 if(style===9){const cell=w/32;for(let i=0;i<250;i++){ctx.fillStyle=[ink,accent,secondary][Math.floor(rs()*3)];ctx.globalAlpha=.12+rs()*.33;ctx.fillRect(Math.floor(rs()*32)*cell,Math.floor(rs()*h/cell)*cell,cell,cell)}ctx.globalAlpha=1;rectangle(.05,.85,.90,.03,accent)}
 if(style===10){for(let i=0;i<14;i++){ctx.save();ctx.translate(w*.5,h*.5);ctx.rotate((rs()-.5)*3);ctx.strokeStyle=i%2?accent:ink;ctx.lineWidth=(.4+rs()*3)*lw;ctx.strokeRect(-w*(.1+i*.04),-h*(.12+i*.024),w*(.2+i*.08),h*(.24+i*.048));ctx.restore()}}
 if(style===11){for(let i=0;i<18;i++){if(i%2)circle(rs(),rs(),rs()*.23,[accent,ink,secondary][i%3]);else rectangle(rs(),rs(),rs()*.25,rs()*.25,[accent,ink,secondary][i%3])}rectangle(.06,.28,.88,.40,bg)}
 if(style===12){for(let i=0;i<9;i++)line(.08,.13+i*.07,.92,.13+i*.07,'#00000014',1);rectangle(.075,.84,.85,.005,ink);circle(.84,.16,.038,ink)}
 if(style===13){for(let i=0;i<11;i++){ctx.globalAlpha=.5;circle(.25+rs()*.6,.20+rs()*.6,.05+rs()*.16,i%2?accent:secondary)}ctx.globalAlpha=1;for(let i=0;i<160;i++){ctx.fillStyle='#4a344415';ctx.fillRect(rs()*w,rs()*h,2*lw,2*lw)}}
 if(style===14){const gr=ctx.createRadialGradient(w*.2,h*.2,10,w*.5,h*.6,w*.8);gr.addColorStop(0,'#f961ad');gr.addColorStop(.45,'#d77085');gr.addColorStop(1,'#333f83');ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);for(let i=0;i<220;i++){let sz=rs()*w*.006;ctx.fillStyle=rs()>.5?'#ffffff2b':'#0c12112a';ctx.fillRect(rs()*w,rs()*h,sz,sz)}}
 const fontScale=w/520;for(let i=0;i<s.layers.length;i++){let l=s.layers[i];ctx.save();ctx.globalAlpha=clamp(l.opacity??1,0,1);ctx.translate(l.x*w,l.y*h);ctx.rotate((l.rot||0)*Math.PI/180);if(l.type==='rect'){ctx.fillStyle=l.color||accent;ctx.fillRect(0,0,l.w*w,(l.height||.1)*h)}else if(l.type==='circle'){circle(0,0,l.w,l.color||accent)}else if(l.type==='image'&&l._img?.complete){let im=l._img,ww=l.w*w,hh=(l.height||.25)*h;ctx.drawImage(im,0,0,ww,hh)}else if(l.type==='text'){ctx.textBaseline='top';ctx.textAlign=l.align||'left';ctx.fillStyle=l.color||ink;ctx.font=`${l.weight||800} ${clamp(l.size||40,8,200)*fontScale}px ${l.font||'Arial'}`;let px=clamp(l.size||40,8,200)*fontScale;let lines=String(l.text||'').split('\n');for(let j=0;j<lines.length;j++){let text=lines[j];ctx.fillText(text,0,j*px*1.05,l.w*w||undefined)}}ctx.restore()}
 ctx.restore()}
 render(dt,ctx,w,h){ctx.fillStyle='#111214';ctx.fillRect(0,0,w,h);let ratio=this.formatRatio,margin=clamp(Math.min(w,h)*.11,25,75);let pw=Math.min(w-2*margin,(h-2*margin)*ratio),ph=pw/ratio;this.stage={x:(w-pw)/2,y:(h-ph)/2,w:pw,h:ph};ctx.shadowColor='#00000099';ctx.shadowBlur=32;ctx.shadowOffsetY=12;ctx.fillStyle='#fff';ctx.fillRect(this.stage.x,this.stage.y,pw,ph);ctx.shadowBlur=0;ctx.shadowOffsetY=0;this.drawPoster(ctx,this.stage.x,this.stage.y,pw,ph);if(this.selected){const l=this.selected;let x=this.stage.x+l.x*pw,y=this.stage.y+l.y*ph;ctx.strokeStyle='#d9f45b';ctx.lineWidth=1.5;ctx.setLineDash([5,4]);let bw=l.w*pw,bh=l.type==='text'?Math.max(18,l.size*pw/520*1.1*String(l.text).split('\n').length):(l.height||l.w)*ph;ctx.strokeRect(x-5,y-5,bw+10,bh+10);ctx.setLineDash([]);ctx.fillStyle='#d9f45b';ctx.fillRect(x-8,y-8,6,6)}ctx.fillStyle='#ffffff65';ctx.font='10px monospace';ctx.fillText(`${POSTER_STYLES[this.state.style].toUpperCase()} / SEED ${this.state.seed}`,19,h-40)}
 pointerDown(x,y){const st=this.stage;if(x<st.x||y<st.y||x>st.x+st.w||y>st.y+st.h)return false;const xx=(x-st.x)/st.w,yy=(y-st.y)/st.h;for(let i=this.state.layers.length-1;i>=0;i--){let l=this.state.layers[i],height=l.type==='text'?clamp((l.size||40)/520*1.3*Math.max(1,l.text.split('\n').length),.035,.9):l.height||l.w;if(xx>=l.x-.02&&xx<l.x+l.w+.03&&yy>=l.y-.02&&yy<l.y+height+.02){this.remember();this.state.selected=i;this.drag={x:xx-l.x,y:yy-l.y};this.api.requestControls();return true}}return true}
 pointerMove(x,y){if(!this.drag)return;const st=this.stage;this.selected.x=clamp((x-st.x)/st.w-this.drag.x,-.3,1.3);this.selected.y=clamp((y-st.y)/st.h-this.drag.y,-.3,1.3)}
 pointerUp(){this.drag=null}
 makeImage(dataURL){this.remember();const l={id:Date.now(),type:'image',name:'IMAGE',x:.12,y:.42,w:.76,height:.31,rot:0,opacity:1,dataURL};this.state.layers.push(l);this.state.selected=this.state.layers.length-1;this.hydrateImages();this.api.requestControls()}
 hydrateImages(){this.state.layers.forEach(l=>{if(l.type==='image'&&l.dataURL){const img=new Image();img.src=l.dataURL;l._img=img}})}
 exportCanvas(){let scale=1;let ratio=this.formatRatio;let w=this.state.format==='CUSTOM'?clamp(this.state.customW,200,4096):this.state.format==='16:9'?1600:this.state.format==='A4'?1240:this.state.format==='A3'?1754:1080;let h=this.state.format==='CUSTOM'?clamp(this.state.customH,200,4096):Math.round(w/ratio);const c=document.createElement('canvas');c.width=w;c.height=h;this.drawPoster(c.getContext('2d'),0,0,w,h);return c}
 controls(){
 const s=this.state,l=this.selected;
 const style=select('posStyle','Design treatment',POSTER_STYLES.map((p,i)=>[String(i),p]),String(s.style))
   +select('posFormat','Canvas format',[...FORMATS,['CUSTOM','CUSTOM']],s.format)
   +(s.format==='CUSTOM'?textfield('posCustomW','Canvas width (px)',s.customW,'number')+textfield('posCustomH','Canvas height (px)',s.customH,'number'):'')
   +`<div class="button-row">${button('posGenerate','GENERATE NEW',true)}${button('posSeed','NEW SEED')}</div>`
   +range('posSeedSlider','Random seed',s.seed,1,9999,1);
 const content=textfield('posTitle','Main title',s.layers[0]?.text||'')
   +textfield('posSub','Subtitle',s.layers[1]?.text||'')
   +textfield('posFoot','Footer',s.layers[2]?.text||'')
   +`<div class="button-row">${button('posNewText','+ TEXT')}${button('posNewRect','+ RECTANGLE')}${button('posNewCircle','+ CIRCLE')}</div>`
   +`<div class="field"><label class="field-label" for="posUpload">Add your image</label><input id="posUpload" type="file" accept="image/png,image/jpeg,image/webp"></div>`;
 let editor=select('posLayer','Selected layer',s.layers.map((layer,i)=>[String(i),`${i+1}. ${layer.name}`]),String(s.selected))
   +`<div class="button-row">${button('posDuplicate','DUPLICATE')}${button('posDelete','DELETE')}${button('posForward','BRING FORWARD')}${button('posBack','SEND BACK')}</div>`;
 if(l){editor+=range('posX','Position X',l.x*100,-40,130,1,'%')
   +range('posY','Position Y',l.y*100,-40,130,1,'%')
   +range('posW','Width',l.w*100,2,120,1,'%')
   +range('posRot','Rotation',l.rot||0,-180,180,1,'°')
   +range('posOpacity','Opacity',l.opacity??1,0,1,.05);
   if(l.type==='text')editor+=range('posSize','Font size',l.size,8,200,1)+select('posFont','Font',['Arial','Georgia','Impact','Courier New','Trebuchet MS'],l.font||'Arial');
   else editor+=range('posH','Height',(l.height||.1)*100,1,120,1,'%');
   editor+=`<div class="field"><label class="field-label">Custom layer color</label><input id="posColor" type="color" value="${l.color||STYLE_COLORS[s.style][1]}"></div>`;
 }
 editor+=`<div class="button-row">${button('posUndo','↶ UNDO')}${button('posRedo','↷ REDO')}</div>`;
 const locks=`<div class="field">${Object.keys(s.locked).map(k=>`<label class="field-label"><span>Lock ${k}</span><input data-pos-lock="${k}" type="checkbox" ${s.locked[k]?'checked':''}></label>`).join('')}</div>`
 +`<p class="help-text">Regeneration preserves locked properties. The same seed and settings give the same composition.</p>`;
 return controlSection('POSTER STYLE',style)+controlSection('CONTENT',content)+controlSection('LAYER EDITOR',editor)+controlSection('GENERATION LOCKS',locks)+controlSection('EXPORT',`<div class="button-row">${button('posJpg','EXPORT JPG')}${button('posPng','EXPORT PNG')}</div>`);
 }

 bind(root){const s=this.state;const setChange=(id,cb,ev='change')=>{const el=root.querySelector('#'+id);if(el)el.addEventListener(ev,e=>cb(e.target.value))};setChange('posStyle',v=>{this.remember();s.style=+v;this.api.requestControls()});setChange('posFormat',v=>{this.remember();s.format=v;this.api.requestControls()});setChange('posCustomW',v=>s.customW=clamp(+v||1080,200,4096));setChange('posCustomH',v=>s.customH=clamp(+v||1350,200,4096));setChange('posSeedSlider',v=>{s.seed=+v;let l=root.querySelector('#posSeedSliderVal');if(l)l.textContent=v},'input');root.querySelector('#posGenerate').onclick=()=>this.generate();root.querySelector('#posJpg').onclick=()=>this.api.exportJPG();root.querySelector('#posPng').onclick=()=>this.api.exportPNG();root.querySelector('#posSeed').onclick=()=>{s.seed=Math.floor(rand(1,9999));this.generate()};for(let [id,i] of [['posTitle',0],['posSub',1],['posFoot',2]])setChange(id,v=>{this.remember();if(s.layers[i])s.layers[i].text=v});root.querySelector('#posNewText').onclick=()=>this.addLayer('text');root.querySelector('#posNewRect').onclick=()=>this.addLayer('rect');root.querySelector('#posNewCircle').onclick=()=>this.addLayer('circle');root.querySelector('#posUpload').onchange=async e=>{let file=e.target.files[0];if(!file)return;if(!file.type.startsWith('image/'))return this.api.toast('Select an image file');if(file.size>8_000_000)return this.api.toast('Images must be under 8 MB');let fr=new FileReader();fr.onload=()=>this.makeImage(fr.result);fr.readAsDataURL(file)};setChange('posLayer',v=>{s.selected=+v;this.api.requestControls()});root.querySelector('#posDuplicate').onclick=()=>{this.remember();const copy={...this.selected,id:Date.now(),name:this.selected.name+' COPY',x:this.selected.x+.04,y:this.selected.y+.04};s.layers.push(copy);s.selected=s.layers.length-1;this.api.requestControls()};root.querySelector('#posDelete').onclick=()=>{if(s.layers.length>1){this.remember();s.layers.splice(s.selected,1);s.selected=0;this.api.requestControls()}};root.querySelector('#posForward').onclick=()=>this.moveLayer(1);root.querySelector('#posBack').onclick=()=>this.moveLayer(-1);root.querySelector('#posUndo').onclick=()=>this.undo();root.querySelector('#posRedo').onclick=()=>this.redo();root.querySelectorAll('[data-pos-lock]').forEach(el=>el.onchange=e=>{s.locked[el.dataset.posLock]=e.target.checked});let l=this.selected;if(l){for(let [id,key,fac] of [['posX','x',.01],['posY','y',.01],['posW','w',.01],['posRot','rot',1],['posOpacity','opacity',1],['posSize','size',1],['posH','height',.01]]){let el=root.querySelector('#'+id);if(el){el.onpointerdown=()=>this.remember();el.oninput=e=>{l[key]=+e.target.value*fac;let v=root.querySelector('#'+id+'Val');if(v)v.textContent=e.target.value+(e.target.dataset.suffix||'')}}}let co=root.querySelector('#posColor');if(co){co.onchange=e=>{this.remember();l.color=e.target.value}}setChange('posFont',v=>{this.remember();l.font=v})}}
 addLayer(type){this.remember();this.state.layers.push({id:Date.now(),type,name:type.toUpperCase(),text:'NEW TEXT',x:.15,y:.48,w:.4,height:.12,size:32,rot:0,opacity:1,color:'#e9cf61',font:'Arial',weight:900});this.state.selected=this.state.layers.length-1;this.api.requestControls()}
 moveLayer(n){const s=this.state,j=s.selected+n;if(j<0||j>=s.layers.length)return;this.remember();[s.layers[s.selected],s.layers[j]]=[s.layers[j],s.layers[s.selected]];s.selected=j;this.api.requestControls()}
 getState(){return JSON.parse(JSON.stringify(this.state,(k,v)=>k==='_img'?undefined:v))}
 loadState(state){this.state={...this.state,...state};this.init();this.hydrateImages();this.history=[];this.future=[];this.api.requestControls()}
}


/* SOURCE: js/engines/algorithms.js */


const SOURCE={
 'Bubble Sort':['for i in range(n):','  for j in range(n-i-1):','    if a[j] > a[j+1]: swap','return a'],
 'Selection Sort':['for i in range(n):','  find smallest remaining','  swap with position i','return a'],
 'Insertion Sort':['for i in range(1,n):','  while previous > current:','    swap adjacent values','return a'],
 'Merge Sort':['divide array in halves','sort both halves recursively','merge by comparing smallest','return merged result'],
 'Quick Sort':['choose last element as pivot','partition elements around pivot','recurse on both subarrays','return sorted array'],
 'Heap Sort':['build max heap','swap maximum to end','restore heap structure','return sorted array'],
 'Counting Sort':['count each integer frequency','iterate values in ascending order','write frequency copies','return sorted array'],
 'Radix Sort':['normalize negative values','for each base-10 digit:',' stable counting sort by digit','restore original offset'],
 'Breadth-First Search':['enqueue starting node','dequeue next frontier node','visit each undiscovered neighbor','stop when target is found'],
 'Depth-First Search':['push starting node','pop last frontier node','push undiscovered neighbors','stop when target is found'],
 'Dijkstra':['distance[start] = 0','choose smallest tentative distance','relax incident edges','stop at destination'],
 'Bellman-Ford':['initialize all distances','repeat V-1 edge relaxation passes','check for negative weight cycles','return shortest distances'],
 'A* Search':['initialize g-score','choose lowest f = g + h','relax incident edges','reconstruct optimal path'],
 'Topological Sort':['calculate indegree for each node','queue all zero-indegree nodes','remove node and update neighbors','detect cycles if nodes remain'],
 'Prim’s MST':['start with one vertex','choose cheapest crossing edge','add new vertex to the tree','repeat until connected'],
 'Kruskal’s MST':['sort edges by weight','use union-find for components','add non-cycle edges','complete spanning forest'],
 'BFS Pathfinding':['enqueue start cell','visit neighbors in FIFO order','mark parent for each discovery','reconstruct shortest path'],
 'DFS Pathfinding':['push starting cell','explore with a stack','avoid walls and repeated cells','return any found path'],
 'Dijkstra Pathfinding':['set start distance zero','expand minimum distance cell','relax weighted neighbors','reconstruct least-cost path'],
 'A* Pathfinding':['initialize start cell','rank by g + Manhattan heuristic','relax neighboring cells','reconstruct optimal path']};
const NAV=['Sorting','Graph','Grid','Data Structures'];
class AlgorithmEngine{
 constructor(api){this.api=api;this.state={category:'Sorting',sorting:'Bubble Sort',graph:'Breadth-First Search',grid:'BFS Pathfinding',structure:'Stack',array:[41,16,72,34,89,22,55,9,62,47,12,78,28,93,5,67,39],arraySize:24,compare:false,compareWith:'Quick Sort',graphMode:'Move',graphStart:0,graphTarget:5,directed:false,graphNodes:[],graphEdges:[],gridCols:28,gridRows:17,gridWalls:[],gridWeights:{},gridStart:Math.floor(17/2)*28+2,gridTarget:Math.floor(17/2)*28+25,gridTool:'Wall',dsData:[5,7,24,12],dsValue:18};this.steps=[];this.comparison=null;this.index=0;this.timer=0;this.dragNode=null;this.edgeStart=null;this.metrics={};this.runError='';this.initGraph()}
 initGraph(){if(this.state.graphNodes.length)return;let pos=[[.16,.31],[.35,.16],[.52,.39],[.72,.18],[.88,.49],[.72,.77],[.42,.78],[.15,.71]];this.state.graphNodes=pos.map(([x,y],id)=>({id,x,y}));this.state.graphEdges=[[0,1,4],[0,7,3],[0,2,7],[1,3,8],[1,2,2],[2,3,5],[2,6,6],[3,4,2],[4,5,3],[5,6,1],[6,7,4],[2,5,9]].map(([a,b,w])=>({a,b,w}));}
 mount(){this.run();this.api.hint('EDIT THE INPUT · RUN THE REAL ALGORITHM · STEP THROUGH EXECUTION');}
 unmount(){this.dragNode=null}
 resize(){}
 get name(){let s=this.state;return s.category==='Sorting'?s.sorting:s.category==='Graph'?s.graph:s.category==='Grid'?s.grid:s.structure}
 run(){let s=this.state;try{this.runError='';let result;const computedAt=performance.now();if(s.category==='Sorting'){result=runSort(s.sorting,s.array);this.comparison=s.compare?runSort(s.compareWith,s.array):null}else if(s.category==='Graph'){result=runGraph(s.graph,{nodes:s.graphNodes,edges:s.graphEdges,directed:s.directed},s.graphStart,s.graphTarget);this.comparison=null}else if(s.category==='Grid'){result=runGrid(s.grid,{cols:s.gridCols,rows:s.gridRows,walls:s.gridWalls,weights:s.gridWeights,start:s.gridStart,target:s.gridTarget});this.comparison=null}else{result={steps:[{values:s.dsData.slice(),desc:'Ready',line:0,ops:0}],metrics:{ops:0}};this.comparison=null}this.computeMs=performance.now()-computedAt;this.steps=result.steps;this.metrics=result.metrics||{};this.index=0;this.timer=0;this.updateMetrics()}catch(err){this.steps=[{desc:err.message,values:[],ops:0}];this.index=0;this.runError=err.message;this.api.toast(err.message)}this.updateMetrics()}
 restart(){this.index=0;this.timer=0;this.updateMetrics()}
 step(n=1){this.api.pause?.();this.timer=0;this.index=clamp(this.index+n,0,Math.max(0,this.steps.length-1));this.updateMetrics()}
 get current(){return this.steps[Math.floor(this.index)]||{values:[],visited:[],frontier:[],path:[],desc:'No visualization steps'}}
 render(dt,ctx,w,h){ctx.fillStyle='#0c0d0f';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#ffffff0b';ctx.lineWidth=1;for(let x=28;x<w;x+=34){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let y=20;y<h;y+=34){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
 if(this.api.isPlaying()&&this.index<this.steps.length-1){this.timer+=dt;let delay=this.state.category==='Sorting'?.09:.18;while(this.timer>delay&&this.index<this.steps.length-1){this.timer-=delay;this.index++;this.updateMetrics()}}let s=this.state;if(s.category==='Sorting'){this.drawSorting(ctx,w,h);if(this.comparison)this.drawComparison(ctx,w,h)}else if(s.category==='Graph')this.drawGraph(ctx,w,h);else if(s.category==='Grid')this.drawGrid(ctx,w,h);else this.drawStructure(ctx,w,h);ctx.font='10px monospace';ctx.fillStyle='#c1c1c1';ctx.fillText(`STEP ${this.index+1} / ${this.steps.length}  ·  ${String(this.current.desc||'').slice(0,60)}`,19,h-40)}
 drawSorting(ctx,w,h){let a=this.current.values||[];if(!a.length)return;let compare=!!this.comparison,top=compare?65:60,chartH=(compare?h*.43:h*.75),avail=w-60;let max=Math.max(...a.map(v=>Math.abs(v)),1),min=Math.min(...a,0),lo=Math.min(min,0),range=max-lo||1;const bw=avail/a.length;let active=new Set(this.current.active||[]);for(let i=0;i<a.length;i++){let barH=(a[i]-lo)/range*(chartH-22),x=30+i*bw,y=top+chartH-barH;ctx.fillStyle=active.has(i)?'#f2b76d':(this.current.done||[]).includes(i)?'#a6cf58':'#d9f45b';ctx.fillRect(x+1,y,Math.max(1,bw-3),barH);if(bw>20){ctx.fillStyle='#bbb';ctx.font='9px monospace';ctx.fillText(a[i],x+3,top+chartH+16)}}ctx.fillStyle='#8a8a8a';ctx.font='10px monospace';ctx.fillText(this.state.sorting.toUpperCase(),30,top-18)}
 drawComparison(ctx,w,h){let steps=this.comparison.steps,ratio=this.steps.length>1?this.index/(this.steps.length-1):0,frame=steps[Math.round(ratio*(steps.length-1))]||steps[0];let a=frame.values||[],max=Math.max(0,...a),min=Math.min(0,...a),span=Math.max(1,max-min),top=h*.59,chartH=h*.28,avail=w-60,bw=avail/Math.max(a.length,1),active=new Set(frame.active||[]);for(let i=0;i<a.length;i++){let bh=Math.abs(a[i])/span*chartH;let base=top+chartH-(0-min)/span*chartH;let y=a[i]>=0?base-bh:base;ctx.fillStyle=active.has(i)?'#e7aa80':'#8d9fca';ctx.fillRect(30+i*bw+1,y,Math.max(1,bw-3),bh)}ctx.font='10px monospace';ctx.fillStyle='#9ca9ca';ctx.fillText(this.state.compareWith.toUpperCase()+' / EQUIVALENT PROGRESS',30,top-16)}
 drawGraph(ctx,w,h){const s=this.state,cur=this.current,visited=new Set(cur.visited||[]),frontier=new Set(cur.frontier||[]),path=new Set(cur.path||[]),highlight=new Set(cur.highlight||[]);for(let edge of s.graphEdges){let a=s.graphNodes.find(n=>n.id===edge.a),b=s.graphNodes.find(n=>n.id===edge.b);if(!a||!b)continue;let x1=a.x*w,y1=a.y*h,x2=b.x*w,y2=b.y*h;ctx.strokeStyle=highlight.has(edge.a)&&highlight.has(edge.b)?'#f3b35d':'#565960';ctx.lineWidth=highlight.has(edge.a)&&highlight.has(edge.b)?3:1.5;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();if(s.directed){let ang=Math.atan2(y2-y1,x2-x1),mx=x1+(x2-x1)*.77,my=y1+(y2-y1)*.77;ctx.beginPath();ctx.moveTo(mx,my);ctx.lineTo(mx-Math.cos(ang-.5)*8,my-Math.sin(ang-.5)*8);ctx.moveTo(mx,my);ctx.lineTo(mx-Math.cos(ang+.5)*8,my-Math.sin(ang+.5)*8);ctx.stroke()}ctx.fillStyle='#141516';ctx.fillRect((x1+x2)/2-10,(y1+y2)/2-8,20,16);ctx.textAlign='center';ctx.fillStyle='#c5c5c5';ctx.font='10px monospace';ctx.fillText(edge.w,(x1+x2)/2,(y1+y2)/2+4)}for(let n of s.graphNodes){let x=n.x*w,y=n.y*h,r=17;ctx.beginPath();ctx.arc(x,y,r+3,0,Math.PI*2);ctx.fillStyle=n.id===cur.current?'#f5a35a':path.has(n.id)?'#e9d561':visited.has(n.id)?'#d9f45b':frontier.has(n.id)?'#769dcb':'#3d4046';ctx.fill();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#15181a';ctx.fill();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px monospace';ctx.fillStyle='#fff';ctx.fillText(n.id,x,y);if(n.id===s.graphStart||n.id===s.graphTarget){ctx.font='9px monospace';ctx.fillStyle=n.id===s.graphStart?'#c9ef72':'#edac73';ctx.fillText(n.id===s.graphStart?'START':'TARGET',x,y+30)}}ctx.textAlign='left';ctx.textBaseline='alphabetic'}
 drawGrid(ctx,w,h){const s=this.state,cols=s.gridCols,rows=s.gridRows,cell=Math.min((w-30)/cols,(h-63)/rows),ox=(w-cols*cell)/2,oy=(h-rows*cell)/2-5,cur=this.current;this.gridTransform={ox,oy,cell};const visited=new Set(cur.visited||[]),frontier=new Set(cur.frontier||[]),path=new Set(cur.path||[]),walls=new Set(s.gridWalls);for(let i=0;i<cols*rows;i++){let x=ox+(i%cols)*cell,y=oy+Math.floor(i/cols)*cell;let co='#202428';if(walls.has(i))co='#788088';else if(path.has(i))co='#e9cb61';else if(cur.current===i)co='#fff08d';else if(frontier.has(i))co='#7e9fd0';else if(visited.has(i))co='#4e6f4d';else if(s.gridWeights[i])co='#634953';if(i===s.gridStart)co='#d9f45b';if(i===s.gridTarget)co='#ef9164';ctx.fillStyle=co;ctx.fillRect(x+1,y+1,cell-2,cell-2);if(cell>17&&(i===s.gridStart||i===s.gridTarget)){ctx.font='bold 10px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#141414';ctx.fillText(i===s.gridStart?'S':'T',x+cell/2,y+cell/2)}}ctx.textAlign='left';ctx.textBaseline='alphabetic'}
 drawStructure(ctx,w,h){let a=this.state.dsData,name=this.state.structure;ctx.font='12px monospace';ctx.fillStyle='#999';ctx.fillText(name.toUpperCase()+' / '+a.length+' ELEMENTS',25,58);if(!a.length){ctx.fillText('EMPTY STRUCTURE — INSERT A VALUE',25,h/2);return}if(name==='Stack'||name==='Queue'||name==='Linked List'){const boxW=Math.min(65,(w-80)/Math.max(a.length,1)-5),y=h*.44;for(let i=0;i<a.length;i++){let x=35+i*(boxW+7);ctx.fillStyle=i===a.length-1?'#d9f45b':'#3c4542';ctx.fillRect(x,y,boxW,boxW*.72);ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.fillStyle=i===a.length-1?'#141414':'#fff';ctx.fillText(a[i],x+boxW/2,y+boxW*.43);ctx.fillStyle='#999';ctx.font='9px monospace';ctx.fillText(i,x+boxW/2,y+boxW*.72+17);if(name==='Linked List'&&i<a.length-1){ctx.fillStyle='#d9f45b';ctx.fillText('→',x+boxW+3,y+boxW*.36)}}ctx.textAlign='left'}else if(name==='Binary Search Tree'||name==='Min Heap'){let nodes=[];if(name==='Min Heap')nodes=a.map((value,i)=>({value,i,left:2*i+1,right:2*i+2}));else{let root=null;for(let v of a){let obj={value:v,i:nodes.length,left:null,right:null};nodes.push(obj);if(root===null)root=obj;else{let cur=root;while(true){const branch=v<cur.value?'left':'right';if(cur[branch]===null){cur[branch]=obj;break}cur=cur[branch]}}}}if(name==='Min Heap'){nodes.forEach(n=>{n.left=nodes[n.left]||null;n.right=nodes[n.right]||null})}let root=nodes[0];const depth=n=>n?1+Math.max(depth(n.left),depth(n.right)):0;let maxDepth=Math.min(6,depth(root));function draw(n,d,x,span){if(!n||d>6)return;let y=78+d*Math.min(75,(h-140)/Math.max(1,maxDepth));if(n.left){ctx.strokeStyle='#65716b';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-span/2,y+Math.min(75,(h-140)/Math.max(1,maxDepth)));ctx.stroke();draw(n.left,d+1,x-span/2,span/2)}if(n.right){ctx.strokeStyle='#65716b';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+span/2,y+Math.min(75,(h-140)/Math.max(1,maxDepth)));ctx.stroke();draw(n.right,d+1,x+span/2,span/2)}ctx.fillStyle='#d9f45b';ctx.beginPath();ctx.arc(x,y,19,0,Math.PI*2);ctx.fill();ctx.fillStyle='#111';ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n.value,x,y)}draw(root,0,w/2,w/2.3);ctx.textAlign='left';ctx.textBaseline='alphabetic'}else{let table=new Map();for(let v of a){let k=((v%8)+8)%8;if(!table.has(k))table.set(k,[]);table.get(k).push(v)}for(let i=0;i<8;i++){let y=75+i*44;ctx.fillStyle='#454b4b';ctx.fillRect(45,y,38,31);ctx.fillStyle='#fff';ctx.font='12px monospace';ctx.fillText(i,60,y+20);let vals=table.get(i)||[];for(let j=0;j<vals.length;j++){ctx.fillStyle=j===0?'#a6ca6d':'#d7a45f';ctx.fillRect(99+j*75,y,65,31);ctx.fillStyle='#111';ctx.fillText(vals[j],114+j*75,y+20)}}}}
 pointerDown(x,y){let s=this.state,w=this.api.w,h=this.api.h;if(s.category==='Grid'){let id=this.gridAt(x,y);if(id<0)return false;this.paintGrid(id);this.dragGrid=true;return true}if(s.category==='Graph'){let near=s.graphNodes.find(n=>Math.hypot(n.x*w-x,n.y*h-y)<20);if(s.graphMode==='Add'){if(!near){s.graphNodes.push({id:Math.max(-1,...s.graphNodes.map(n=>n.id))+1,x:x/w,y:y/h});this.run();this.api.requestControls()}return true}if(s.graphMode==='Move'&&near){this.dragNode=near;return true}if(s.graphMode==='Connect'&&near){if(this.edgeStart!==null&&this.edgeStart!==near.id){if(!s.graphEdges.some(e=>(e.a===this.edgeStart&&e.b===near.id)||(!s.directed&&e.a===near.id&&e.b===this.edgeStart))){s.graphEdges.push({a:this.edgeStart,b:near.id,w:1});this.run()}this.edgeStart=null}else this.edgeStart=near.id;return true}if(s.graphMode==='Delete'&&near){s.graphNodes=s.graphNodes.filter(n=>n.id!==near.id);s.graphEdges=s.graphEdges.filter(e=>e.a!==near.id&&e.b!==near.id);if(s.graphStart===near.id)s.graphStart=s.graphNodes[0]?.id??0;if(s.graphTarget===near.id)s.graphTarget=s.graphNodes.at(-1)?.id??0;this.edgeStart=null;this.run();this.api.requestControls();return true}if(s.graphMode==='Start'&&near){s.graphStart=near.id;this.run();this.api.requestControls();return true}if(s.graphMode==='Target'&&near){s.graphTarget=near.id;this.run();this.api.requestControls();return true}}return false}
 gridAt(x,y){let t=this.gridTransform;if(!t)return -1;let col=Math.floor((x-t.ox)/t.cell),row=Math.floor((y-t.oy)/t.cell);return col>=0&&row>=0&&col<this.state.gridCols&&row<this.state.gridRows?row*this.state.gridCols+col:-1}
 paintGrid(id){let s=this.state;if(s.gridTool==='Start'){s.gridStart=id;s.gridWalls=s.gridWalls.filter(v=>v!==id)}else if(s.gridTool==='Target'){s.gridTarget=id;s.gridWalls=s.gridWalls.filter(v=>v!==id)}else if(s.gridTool==='Weight'){s.gridWeights[id]=5;s.gridWalls=s.gridWalls.filter(v=>v!==id)}else if(s.gridTool==='Erase'){s.gridWalls=s.gridWalls.filter(v=>v!==id);delete s.gridWeights[id]}else if(!s.gridWalls.includes(id)&&id!==s.gridStart&&id!==s.gridTarget)s.gridWalls.push(id);this.run()}
 pointerMove(x,y){if(this.dragNode){this.dragNode.x=clamp(x/this.api.w,.03,.97);this.dragNode.y=clamp(y/this.api.h,.05,.94)}if(this.dragGrid){let id=this.gridAt(x,y);if(id>=0&&this.lastGrid!==id){this.paintGrid(id);this.lastGrid=id}}}
 pointerUp(){if(this.dragNode)this.run();this.dragNode=null;this.dragGrid=false;this.lastGrid=-1}
 maze(){let s=this.state,cols=s.gridCols,rows=s.gridRows,walls=new Set();for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(x===0||y===0||x===cols-1||y===rows-1||Math.random()<.25)walls.add(y*cols+x);walls.delete(s.gridStart);walls.delete(s.gridTarget);s.gridWalls=[...walls];this.run()}
 runStructure(op){let s=this.state,res=nextDataStructure(s.structure,s.dsData,op,Number(s.dsValue));s.dsData=res.data;this.steps=res.steps;this.computeMs=0;this.metrics={ops:res.steps.length-1};this.index=res.steps.length-1;if(res.message)this.api.toast(res.message);this.api.requestControls()}
 updateMetrics(){let el=document.querySelector('#algoStep');if(el)el.textContent=`${this.index+1} / ${this.steps.length}`;let metr=document.querySelector('#algoMetric');if(metr){let f=this.current,parts=[];if(f.comparisons!==undefined)parts.push('Comparisons '+f.comparisons);if(f.swaps!==undefined)parts.push('Swaps '+f.swaps);if(f.ops!==undefined)parts.push('Operations '+f.ops);if(f.visited)parts.push('Visited '+f.visited.length);metr.textContent=(parts.join(' · ')||'Ready')+(this.computeMs!==undefined?' · Compute '+this.computeMs.toFixed(2)+' ms':'')}let description=document.querySelector('#algoDesc');if(description)description.textContent=this.current.desc||'Ready';let code=document.querySelector('#algoCode');if(code){let lines=SOURCE[this.name]||['apply operation','observe result','update structure'];code.innerHTML=lines.map((line,i)=>`<div class="${(this.current.line??-1)===i?'current-line':''}">${String(i+1).padStart(2,'0')}  ${esc(line)}</div>`).join('')}}
 controls(){const s=this.state,cat=s.category,name=this.name,complex=COMPLEXITIES[name];return controlSection('ALGORITHM LAB',`<div class="chip-list">${NAV.map(n=>`<button class="chip ${cat===n?'active':''}" data-algo-category="${n}">${n.toUpperCase()}</button>`).join('')}</div>`+(cat==='Sorting'?select('algoSort','Sorting algorithm',SORTING,s.sorting)+range('algoArrSize','Array size',s.arraySize,5,60,1)+`<div class="button-row">${button('algoRandom','RANDOM ARRAY')}${button('algoReverse','REVERSE')}${button('algoNearly','NEARLY SORTED')}${button('algoDuplicates','DUPLICATES')}</div><div class="field"><label class="field-label">Values (comma-separated)</label><textarea id="algoArray">${s.array.join(', ')}</textarea></div><label class="field-label"><span>Comparison mode</span><input id="algoCompare" type="checkbox" ${s.compare?'checked':''}></label>`+(s.compare?select('algoCompareWith','Compare with',SORTING,s.compareWith):''):cat==='Graph'?select('algoGraph','Graph algorithm',GRAPHS,s.graph)+`<div class="chip-list">${['Move','Add','Connect','Delete','Start','Target'].map(m=>`<button class="chip ${s.graphMode===m?'active':''}" data-graph-tool="${m}">${m.toUpperCase()}</button>`).join('')}</div><div class="field"><label class="field-label"><span>Directed graph</span><input id="graphDirected" type="checkbox" ${s.directed?'checked':''}></label></div><div class="button-row">${button('graphRandom','NEW GRAPH')}${button('graphClear','CLEAR EDGES')}</div>${select('graphStart','Start node',s.graphNodes.map(n=>[String(n.id),String(n.id)]),String(s.graphStart))}${select('graphTarget','Target node',s.graphNodes.map(n=>[String(n.id),String(n.id)]),String(s.graphTarget))}<p class="help-text">Use CONNECT then click two nodes. Edit each edge weight with the list below.</p><div class="field"><label class="field-label">Edge weights</label><div style="max-height:120px;overflow:auto">${s.graphEdges.map((e,i)=>`<div class="field-label" style="margin:5px 0"><span>${e.a} → ${e.b}</span><input aria-label="Edge ${e.a} to ${e.b} weight" type="number" value="${e.w}" style="width:56px;background:#202022;color:white;border:1px solid #444;padding:4px" data-edge="${i}" step="1"></div>`).join('')}</div></div>`:cat==='Grid'?select('algoGrid','Pathfinding algorithm',GRIDS,s.grid)+`<div class="chip-list">${['Wall','Erase','Weight','Start','Target'].map(m=>`<button class="chip ${s.gridTool===m?'active':''}" data-grid-tool="${m}">${m.toUpperCase()}</button>`).join('')}</div><div class="button-row">${button('gridMaze','RANDOM MAZE')}${button('gridClear','CLEAR WALLS')}${button('gridReset','RESET ALL')}</div><p class="help-text">Drag on cells to paint obstacles. Weighted cells have traversal cost 5.</p>`:select('algoStructure','Data structure',STRUCTURES,s.structure)+textfield('dsValue','Value',s.dsValue,'number')+`<div class="button-row">${button('dsInsert','INSERT')}${button('dsRemove','REMOVE')}${button('dsSearch','PEEK / FIND')}</div>`+`<p class="help-text">Stack and queue remove at the correct endpoint. Heap maintains heap order; hash table displays collisions by bucket.</p>`)+`<div class="button-row" style="margin-top:14px">${button('algoRun','▶ EXECUTE',true)}${button('algoPrev','← STEP')}${button('algoNext','STEP →')}</div>`)+controlSection('EXECUTION TRACE',`<div class="field-label"><span>Current step</span><span id="algoStep" class="field-value">${this.index+1} / ${this.steps.length}</span></div><div id="algoMetric" class="algo-caption">Execution metrics</div><div class="subhead">PSEUDOCODE</div><div id="algoCode" class="code-view algo-pseudocode"></div><div class="algo-caption" id="algoDesc">${esc(this.current.desc||'Ready')}</div>`)+controlSection('COMPLEXITY',complex?`<div class="mini-grid"><div class="mini-card">BEST<b>${complex[0]}</b></div><div class="mini-card">WORST<b>${complex[1]}</b></div><div class="mini-card">SPACE<b>${complex[2]}</b></div><div class="mini-card">STABLE<b>${complex[3]}</b></div></div><p class="help-text">Bounds depend on implementation and data representation. Algorithm playback speed is not computation time.</p>`:`<p class="help-text">Explore ${esc(name)} with real intermediate execution states. For grid paths, cost and length depend on walls, weights and algorithm choice.</p>`)}
 bind(root){let s=this.state;root.querySelectorAll('[data-algo-category]').forEach(e=>e.onclick=()=>{s.category=e.dataset.algoCategory;this.run();this.api.requestControls()});const on=(id,fn,event='change')=>{let el=root.querySelector('#'+id);if(el)el.addEventListener(event,e=>fn(e.target))};on('algoSort',e=>{s.sorting=e.value;this.run();this.api.requestControls()});on('algoArrSize',e=>{s.arraySize=+e.value;let v=root.querySelector('#algoArrSizeVal');if(v)v.textContent=e.value},'input');const randomArray=()=>{s.array=Array.from({length:s.arraySize},()=>Math.floor(rand(4,95)));this.run();this.api.requestControls()};on('algoArray',e=>{let a=e.value.split(',').map(v=>v.trim());if(a.some(v=>v==='')){this.api.toast('Enter comma-separated integers without empty entries');return}a=a.map(Number);if(a.length>60||!a.length||a.some(v=>!Number.isFinite(v)||!Number.isInteger(v))){this.api.toast('Enter 1–60 integer values');return}s.array=a;this.run()});for(let [id,fn] of [['algoRandom',randomArray],['algoReverse',()=>{s.array=Array.from({length:s.arraySize},(_,i)=>s.arraySize-i);this.run();this.api.requestControls()}],['algoNearly',()=>{s.array=Array.from({length:s.arraySize},(_,i)=>i+1);for(let k=0;k<3;k++){let a=Math.floor(rand(0,s.arraySize)),b=Math.floor(rand(0,s.arraySize));[s.array[a],s.array[b]]=[s.array[b],s.array[a]]}this.run();this.api.requestControls()}],['algoDuplicates',()=>{s.array=Array.from({length:s.arraySize},()=>Math.floor(rand(1,7))*10);this.run();this.api.requestControls()}]]){const el=root.querySelector('#'+id);if(el)el.onclick=fn}on('algoCompare',e=>{s.compare=e.checked;this.run();this.api.requestControls()});on('algoCompareWith',e=>{s.compareWith=e.value;this.run()});on('algoGraph',e=>{s.graph=e.value;this.run();this.api.requestControls()});root.querySelectorAll('[data-graph-tool]').forEach(e=>e.onclick=()=>{s.graphMode=e.dataset.graphTool;this.api.requestControls()});on('graphDirected',e=>{s.directed=e.checked;this.run();this.api.requestControls()});on('graphStart',e=>{s.graphStart=+e.value;this.run()});on('graphTarget',e=>{s.graphTarget=+e.value;this.run()});root.querySelectorAll('[data-edge]').forEach(el=>el.onchange=e=>{s.graphEdges[+el.dataset.edge].w=+e.target.value;this.run()});const graphRandom=root.querySelector('#graphRandom');if(graphRandom)graphRandom.onclick=()=>{s.graphNodes=Array.from({length:9},(_,id)=>({id,x:rand(.08,.92),y:rand(.12,.88)}));s.graphEdges=[];for(let i=0;i<9;i++)for(let j=i+1;j<9;j++)if(Math.random()<.27)s.graphEdges.push({a:i,b:j,w:Math.floor(rand(1,10))});s.graphStart=0;s.graphTarget=8;this.run();this.api.requestControls()};let graphClear=root.querySelector('#graphClear');if(graphClear)graphClear.onclick=()=>{s.graphEdges=[];this.run();this.api.requestControls()};on('algoGrid',e=>{s.grid=e.value;this.run();this.api.requestControls()});root.querySelectorAll('[data-grid-tool]').forEach(e=>e.onclick=()=>{s.gridTool=e.dataset.gridTool;this.api.requestControls()});for(let[id,fn]of[['gridMaze',()=>this.maze()],['gridClear',()=>{s.gridWalls=[];this.run()}],['gridReset',()=>{s.gridWalls=[];s.gridWeights={};this.run()}]]){let el=root.querySelector('#'+id);if(el)el.onclick=fn}on('algoStructure',e=>{s.structure=e.value;s.dsData=[];this.run();this.api.requestControls()});on('dsValue',e=>s.dsValue=+e.value,'input');for(let[id,op]of[['dsInsert','Insert'],['dsRemove','Remove'],['dsSearch','Search']]){let el=root.querySelector('#'+id);if(el)el.onclick=()=>this.runStructure(op)}let run=root.querySelector('#algoRun');if(run)run.onclick=()=>{this.run();this.api.play?.()};let prev=root.querySelector('#algoPrev');if(prev)prev.onclick=()=>this.step(-1);let next=root.querySelector('#algoNext');if(next)next.onclick=()=>this.step(1);this.updateMetrics()}
 getState(){return JSON.parse(JSON.stringify(this.state))}
 loadState(state){this.state={...this.state,...state};this.initGraph();this.run();this.api.requestControls()}
}


/* SOURCE: js/app.js */








const INFO={kinetic:['ENGINE 01 / TYPOGRAPHY','Make letters move.','Type something. Break the rules of gravity.','KINETIC TYPE'],particles:['ENGINE 02 / SIMULATION','Sculpt particles.','Thousands of points. Infinite possibilities.','PARTICLE WORLD'],posters:['ENGINE 03 / GENERATIVE DESIGN','Make a statement.','Composition, chaos, and a little bit of luck.','POSTER MACHINE'],algorithms:['ENGINE 04 / COMPUTER SCIENCE','See how it works.','Watch real algorithms think, one step at a time.','ALGORITHM ARENA']};
class App{
 constructor(){
  this.canvas=$('#mainCanvas');
  this.ctx=this.canvas.getContext('2d',{alpha:false});
  this.w=0;this.h=0;this.playing=true;this.speed=1;this.mode='kinetic';this.last=performance.now();this.lastFps=this.last;this.frames=0;this.fps=60;this.activePointer=null;this.inFlight=false;this.msgTimer=null;this.homeActive=true;
  this.api={ctx:this.ctx,w:0,h:0,requestControls:()=>this.controls(),toast:m=>this.toast(m),hint:t=>$('#canvasHint').textContent=t,isPlaying:()=>this.playing,pause:()=>this.setPlaying(false),play:()=>this.setPlaying(true),record:()=>this.record(),exportJPG:()=>this.exportJPG(),exportPNG:()=>this.exportPNG()};
  this.engines={kinetic:new KineticEngine(this.api),particles:new ParticleEngine(this.api),posters:new PosterEngine(this.api),algorithms:new AlgorithmEngine(this.api)};
  this.active=this.engines[this.mode];this.collapsedSections={};
  this.bind();
  this.gallery=new Gallery(this);
  this.applyTheme(this.storedTheme());
  this.resize();
  this.navigate(location.hash.slice(1).split('/').pop()||'home',false);
  new ResizeObserver(()=>this.resize()).observe($('#workspace'));
  this.anim=requestAnimationFrame(t=>this.frame(t));
 }
 switchTheme(theme){
  if(this.homeActive&&this.gallery){
    this.gallery.transitionTheme(theme);
  }else{
    this.applyTheme(theme);
  }
 }
 storedTheme(){try{return localStorage.getItem('ml_theme')||'dark'}catch(e){return 'dark'}}
 applyTheme(theme='dark'){
  const light=theme==='light';
  document.body.classList.toggle('light',light);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',light?'#eef4f8':'#0b0b0c');
  document.querySelectorAll('[data-theme-set]').forEach(btn=>btn.classList.toggle('active',btn.dataset.themeSet===theme));
  $('#themeBtn').innerHTML=light?'◑ <span>Switch to black mode</span>':'◐ <span>Switch to white mode</span>';
  try{localStorage.setItem('ml_theme',theme)}catch(e){}
 }
 bind(){
  document.querySelectorAll('[data-engine]').forEach(b=>b.onclick=()=>this.navigate(b.dataset.engine));
  window.addEventListener('hashchange',()=>{const target=location.hash.slice(1).split('/').pop()||'home';if((target==='home'&&this.homeActive)||(target===this.mode&&!this.homeActive))return;this.navigate(target,false)});
  $('#homeBtn').onclick=()=>this.gallery.close();
  $('#restartBtn').onclick=()=>{this.active.restart?this.active.restart():this.active.reset();this.toast('Simulation reset')};
  $('#playBtn').onclick=()=>this.togglePlay();
  $('#speedInput').oninput=e=>{this.speed=+e.target.value;$('#speedValue').textContent=this.speed.toFixed(1)+'×'};
  $('#exportBtn').onclick=()=>this.exportPNG();$('#snapshotBtn').onclick=()=>this.exportPNG();$('#sendToPoster').onclick=()=>this.sendPoster();$('#exportProjectBtn').onclick=()=>this.exportProject();
  $('#fullscreenBtn').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else $('#workspace').requestFullscreen?.()};
  $('#saveBtn').onclick=()=>this.saveProject();$('#libraryBtn').onclick=()=>this.library();$('#closeLibrary').onclick=()=>$('#libraryDialog').close();$('.close-dialog').onclick=()=>$('#libraryDialog').close();$('#importBtn').onclick=()=>$('#importFile').click();$('#importFile').onchange=e=>this.importFile(e);
  $('#themeBtn').onclick=()=>this.switchTheme(document.body.classList.contains('light')?'dark':'light');
  document.querySelectorAll('[data-theme-set]').forEach(btn=>btn.onclick=(e)=>{e.preventDefault();this.switchTheme(btn.dataset.themeSet)});
  $('#lightGetStarted')?.addEventListener('click',()=>$('#lightTools')?.scrollIntoView({behavior:'smooth',block:'center'}));
  $('#lightBrand')?.addEventListener('click',()=>this.showReferenceTools());
  $('#referenceBrand')?.addEventListener('click',()=>this.showReferenceTools());
  $('#lightJoinBtn')?.addEventListener('click',()=>{$('#lightTools')?.scrollIntoView({behavior:'smooth',block:'start'});this.toast('Pick a workspace to get started')});
  $('#referenceGetStarted')?.addEventListener('click',()=>this.showReferenceTools());
  $('#referenceJoin')?.addEventListener('click',()=>{
    const email=$('#referenceEmail');
    if(email.value.trim()&&!email.checkValidity()){email.reportValidity();return}
    this.toast('Email signups are not connected yet. Explore the four creative tools below.');
    this.showReferenceTools();
  });
  document.querySelectorAll('[data-ref-action]').forEach(btn=>btn.addEventListener('click',()=>{
    const action=btn.dataset.refAction;
    if(action==='products'){this.showReferenceTools();return}
    const data={
      how:['HOW MOTION LAB WORKS','Choose one of the four creative engines below. Adjust its controls in real time, save locally, and export your result as PNG or editable JSON. No account or payment is required.'],
      pricing:['PRICING','MOTION LAB is free to run locally and can be hosted as a static site. There is no paid service, account, or subscription required.'],
      blog:['PROJECT NOTES','Explore experimental typography, particle motion, procedural poster composition, and visual algorithm tools. This project does not currently publish a separate blog.']
    }[action];
    if(!data)return;
    const dialog=$('#referenceInfo');$('#referenceInfoTitle').textContent=data[0];$('#referenceInfoText').textContent=data[1];dialog.showModal();
  }));
  $('#referenceInfoClose')?.addEventListener('click',()=>$('#referenceInfo').close());
  $('#localStatusBtn')?.addEventListener('click',()=>{
    $('#referenceInfoTitle').textContent='LOCAL / LIVE';
    $('#referenceInfoText').textContent='Your creative engines run directly in your browser. Projects can be saved locally and exported; no account, external API, or cloud processing is required.';
    $('#referenceInfo').showModal();
  });
  $('#referenceEmail')?.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$('#referenceJoin').click()}});
  $('#saveStatus')?.addEventListener('click',()=>this.library());

  this.canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;this.canvas.setPointerCapture(e.pointerId);const {x,y}=this.coords(e);this.active.pointerDown?.(x,y);this.activePointer=e.pointerId});
  this.canvas.addEventListener('pointermove',e=>{const{x,y}=this.coords(e);this.active.pointerMove?.(x,y)});
  const release=e=>{if(this.activePointer!==null){this.active.pointerUp?.();this.activePointer=null}};
  this.canvas.addEventListener('pointerup',release);this.canvas.addEventListener('pointercancel',release);
  document.addEventListener('keydown',e=>{
    let typing=e.target instanceof HTMLElement&&(e.target.matches('input,textarea,select')||e.target.isContentEditable);
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(this.homeActive)this.toast('Open a workspace to save a project');else this.saveProject();return}
    if(typing)return;
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey){
      if(e.key.toLowerCase()==='t'){this.switchTheme(document.body.classList.contains('light')?'dark':'light');return}
      if(this.homeActive){
        if(['1','2','3','4'].includes(e.key)){
          const engine=['kinetic','particles','posters','algorithms'][Number(e.key)-1];
          const card=this.gallery.visibleCardFor(engine);
          if(card){e.preventDefault();this.gallery.open(card)}
          return;
        }
        if(e.key.toLowerCase()==='r'){this.gallery.pulseCards();return}
      }else if(e.key==='Escape'){
        const openDialog=document.querySelector('dialog[open]');
        if(!openDialog){e.preventDefault();this.gallery.close()}
        return;
      }
    }
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(this.mode==='posters')e.shiftKey?this.active.redo():this.active.undo();return}
    if(e.code==='Space'){e.preventDefault();this.togglePlay()}
    if(e.key==='r'&&!e.ctrlKey){this.active.restart?this.active.restart():this.active.reset()}
    if(e.key==='ArrowRight'&&this.mode==='algorithms')this.active.step(1);
    if(e.key==='ArrowLeft'&&this.mode==='algorithms')this.active.step(-1)
  })
 }
 showReferenceTools(){const mobile=matchMedia('(max-width:849px)').matches;document.querySelector(mobile?'#lightTools':'#referenceTools')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:mobile?'center':'end'});document.querySelectorAll(mobile?'.light-engine-card':'.reference-card').forEach(card=>{card.classList.remove('attention');void card.offsetWidth;card.classList.add('attention')})}
 coords(e){const r=this.canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*this.w/r.width,y:(e.clientY-r.top)*this.h/r.height}}
 resize(){const r=this.canvas.getBoundingClientRect();if(r.width<1||r.height<1)return;let dpr=Math.min(window.devicePixelRatio||1,2);this.w=r.width;this.h=r.height;this.canvas.width=Math.round(r.width*dpr);this.canvas.height=Math.round(r.height*dpr);this.ctx.setTransform(dpr,0,0,dpr,0,0);this.api.w=this.w;this.api.h=this.h;$('#canvasMetrics').textContent=`${Math.floor(this.w)} × ${Math.floor(this.h)}`;this.active?.resize?.()}
 navigate(mode,changeHash=true){
  if(mode==='home'||mode===''){
    if(!this.homeActive)this.active?.unmount?.();
    this.homeActive=true;this.playing=false;document.body.classList.add('home-active');if(changeHash&&location.hash!=='#/home')location.hash='/home';this.gallery?.start();return;
  }
  if(!INFO[mode])mode='kinetic';
  const comingFromHome=Boolean(this.homeActive);
  if(!comingFromHome)this.active?.unmount?.();
  this.homeActive=false;document.body.classList.remove('home-active');this.gallery?.stop();this.mode=mode;this.active=this.engines[mode];this.playing=true;$('#playBtn').textContent='Ⅱ';$('#playbackLabel').textContent='RUNNING';
  let inf=INFO[mode];$('#pageTitle').textContent=inf[3];$('#workspaceEyebrow').textContent=inf[0];$('#workspaceTitle').textContent=inf[1];$('#workspaceDesc').textContent=inf[2];$('#canvasLabel').textContent='CANVAS / '+(['kinetic','particles','posters','algorithms'].indexOf(mode)+1).toString().padStart(2,'0');$('#workspaceMeta').textContent=mode==='algorithms'?'LIVE EXECUTION':mode==='posters'?'LIVE EDITOR':'LIVE CANVAS';$('#transportTag').textContent=mode==='algorithms'?'STEP PLAYER':mode==='posters'?'WORKSPACE':'SIMULATION';document.querySelectorAll('[data-engine]').forEach(b=>b.classList.toggle('selected',b.dataset.engine===mode));if(changeHash&&location.hash!==`#/${mode}`)location.hash=`/${mode}`;this.resize();this.active.mount();this.controls();$('#inspectorControls').scrollTop=0;$('#sendToPoster').disabled=mode==='posters';
 }
 controls(){
  const el=$('#inspectorControls');el.innerHTML=this.active.controls();this.active.bind(el);
  const collapsed=this.collapsedSections[this.mode]||new Set();
  el.querySelectorAll('.section').forEach((section,index)=>{
    const header=section.querySelector(':scope > .section-title');
    if(!header)return;
    const key=header.textContent.trim().replace(/⌄/g,'');
    const isClosed=collapsed.has(key);
    section.classList.toggle('is-collapsed',isClosed);
    header.setAttribute('aria-expanded',String(!isClosed));
    header.addEventListener('click',()=>{
      const closed=section.classList.toggle('is-collapsed');
      header.setAttribute('aria-expanded',String(!closed));
      if(closed)collapsed.add(key);else collapsed.delete(key);
      this.collapsedSections[this.mode]=collapsed;
    });
  });
 }
 setPlaying(value){this.playing=Boolean(value);$('#playBtn').textContent=this.playing?'Ⅱ':'▶';$('#playbackLabel').textContent=this.playing?'RUNNING':'PAUSED'}
 togglePlay(){this.setPlaying(!this.playing)}
 frame(t){let dt=clamp((t-this.last)/1000,0,.04);this.last=t;this.frames++;if(t-this.lastFps>800){this.fps=Math.round(this.frames*1000/(t-this.lastFps));$('#fpsCounter').textContent=this.fps+' FPS';this.lastFps=t;this.frames=0}if(this.w&&this.h)this.ctx.setTransform(this.canvas.width/this.w,0,0,this.canvas.height/this.h,0,0);if(!this.homeActive&&this.w&&this.h){try{this.active.render(this.playing?dt*this.speed:0,this.ctx,this.w,this.h)}catch(e){console.error('Render error',e);this.toast('Rendering error: '+e.message);this.playing=false}}this.anim=requestAnimationFrame(n=>this.frame(n))}
 async exportPNG(){try{if(this.mode==='posters')await png(this.active.exportCanvas(),'motion-lab-poster.png');else await png(this.canvas,`motion-lab-${this.mode}.png`);this.toast('PNG exported successfully')}catch(e){this.toast('Export failed: '+e.message)}}
 sendPoster(){if(this.mode==='posters')return;try{const data=this.canvas.toDataURL('image/png');this.engines.posters.makeImage(data);this.navigate('posters');this.toast('Canvas transferred to Poster Machine as an editable image layer')}catch(e){this.toast('Transfer failed: '+e.message)}}
 async exportJPG(){if(this.mode!=='posters')return;try{let canvas=this.active.exportCanvas();let blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('JPEG encoding failed')),'image/jpeg',.94));download(blob,'motion-lab-poster.jpg');this.toast('JPEG exported successfully')}catch(e){this.toast(e.message)}}
 async record(){try{await record(this.canvas,5);this.toast('WebM recording saved')}catch(e){this.toast(e.message)}}
 exportProject(){let data={app:'MOTION LAB',version:1,engine:this.mode,name:this.mode.toUpperCase()+' '+new Date().toLocaleDateString(),state:this.active.getState()};json(data,'motion-lab-'+this.mode+'.json');this.toast('Editable project JSON exported')}
 async saveProject(){let defaultName=(this.mode==='posters'?'Poster':INFO[this.mode][3])+' '+new Date().toLocaleDateString();let name=prompt('Project name',defaultName);if(name===null)return;name=name.trim()||defaultName;try{let project={id:uniqueId(),name,engine:this.mode,version:1,created:new Date().toISOString(),updated:new Date().toISOString(),state:this.active.getState()};await projects.put(project);$('#saveStatus').textContent='SAVED LOCALLY';this.toast('Saved to your local project library')}catch(e){this.toast('Save failed: '+e.message)}}
 async library(){try{const list=await projects.getAll();let el=$('#libraryList');el.innerHTML=list.length?list.sort((a,b)=>b.updated.localeCompare(a.updated)).map(p=>`<div class="project-row"><div><b>${esc(p.name)}</b><small>${esc(INFO[p.engine]?.[3]||'UNKNOWN')} · ${new Date(p.updated).toLocaleDateString()}</small></div><div class="button-row"><button class="action-button" data-load="${esc(p.id)}">OPEN</button><button class="action-button" data-duplicate="${esc(p.id)}">COPY</button><button class="action-button" data-rename="${esc(p.id)}">RENAME</button><button class="action-button" data-delete="${esc(p.id)}">DELETE</button></div></div>`).join(''):'<div class="empty-message">No saved projects yet. Save something to see it here.</div>';el.querySelectorAll('[data-load]').forEach(b=>b.onclick=async()=>{let p=await projects.get(b.dataset.load);if(p){this.navigate(p.engine);this.active.loadState(p.state);$('#libraryDialog').close();this.toast('Project loaded')}});el.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this saved project?'))return;await projects.delete(b.dataset.delete);this.library()});el.querySelectorAll('[data-duplicate]').forEach(b=>b.onclick=async()=>{let p=await projects.get(b.dataset.duplicate);if(p){p.id=uniqueId();p.name+=' (copy)';p.created=new Date().toISOString();p.updated=p.created;await projects.put(p);this.library()}});el.querySelectorAll('[data-rename]').forEach(b=>b.onclick=async()=>{let p=await projects.get(b.dataset.rename);if(!p)return;let n=prompt('Rename project',p.name);if(n&&n.trim()){p.name=n.trim();p.updated=new Date().toISOString();await projects.put(p);this.library()}});$('#libraryDialog').showModal()}catch(e){this.toast('Library error: '+e.message)}}
 async importFile(e){let f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>12_000_000)return this.toast('Project file is too large');try{let obj=safeJSON(JSON.parse(await f.text()));this.navigate(obj.engine);this.active.loadState(obj.state);this.toast('Imported '+INFO[obj.engine][3])}catch(err){this.toast('Could not import project: '+err.message)}}
 toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(this.msgTimer);this.msgTimer=setTimeout(()=>el.classList.remove('show'),3200)}
}
window.motionLab=new App();


})();