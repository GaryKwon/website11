import {$,clamp,download,esc,uniqueId} from './core/util.js';
import {projects,safeJSON} from './core/storage.js';
import {png,json,record} from './core/export.js';
import {Gallery} from './core/gallery.js';
import {KineticEngine} from './engines/kinetic.js';
import {ParticleEngine} from './engines/particles.js';
import {PosterEngine} from './engines/posters.js';
import {AlgorithmEngine} from './engines/algorithms.js';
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
