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
  this.w=0;this.h=0;this.playing=true;this.speed=1;this.mode='kinetic';this.last=performance.now();this.activePointer=null;this.msgTimer=null;this.homeActive=true;
  this.api={ctx:this.ctx,w:0,h:0,requestControls:()=>this.controls(),toast:m=>this.toast(m),hint:t=>$('#canvasHint').textContent=t,isPlaying:()=>this.playing,pause:()=>this.setPlaying(false),play:()=>this.setPlaying(true),record:()=>this.record(),exportJPG:()=>this.exportJPG(),exportPNG:()=>this.exportPNG()};
  this.engines={kinetic:new KineticEngine(this.api),particles:new ParticleEngine(this.api),posters:new PosterEngine(this.api),algorithms:new AlgorithmEngine(this.api)};
  this.active=this.engines[this.mode];this.collapsedSections={};
  this.bind();
  this.gallery=new Gallery(this);
  this.applyTheme(this.storedTheme());
  this.resize();
  this.navigate(location.hash.slice(1).split('/').pop()||'home',false);
  if(document.fonts){
    this.fontsReady=Promise.allSettled([400,700].map(weight=>document.fonts.load(weight+' 16px D2Coding')));
    this.fontsReady.then(()=>{if(!this.homeActive && this.mode==='kinetic')this.active.resize()});
  }
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe($('#workspace'));
  document.addEventListener('visibilitychange',()=>{this.last=performance.now();if(document.hidden){cancelAnimationFrame(this.anim);this.anim=0;this.gallery.stop()}else{if(this.homeActive)this.gallery.start();if(!this.anim)this.anim=requestAnimationFrame(t=>this.frame(t))}});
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
  document.querySelectorAll('[data-theme-set]').forEach(btn=>{btn.classList.toggle('active',btn.dataset.themeSet===theme);btn.setAttribute('aria-pressed',String(btn.dataset.themeSet===theme))});
  $('#themeBtn').textContent=light?'Switch to black mode':'Switch to white mode';
  try{localStorage.setItem('ml_theme',theme)}catch(e){}
 }
 bind(){
  $('#engineSelect').onchange=e=>this.navigate(e.target.value);
  window.addEventListener('hashchange',()=>{const target=location.hash.slice(1).split('/').pop()||'home';if((target==='home'&&this.homeActive)||(target===this.mode&&!this.homeActive))return;this.navigate(target,false)});
  $('#homeBtn').onclick=()=>this.gallery.close();
  $('#restartBtn').onclick=()=>this.restart();
  $('#playBtn').onclick=()=>this.togglePlay();
  $('#speedInput').oninput=e=>{this.speed=+e.target.value;$('#speedValue').textContent=this.speed.toFixed(1)+'×'};
  $('#exportBtn').onclick=()=>this.exportPNG();$('#sendToPoster').onclick=()=>this.sendPoster();$('#exportProjectBtn').onclick=()=>this.exportProject();
  $('#fullscreenBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('#workspace').requestFullscreen)await $('#workspace').requestFullscreen();else this.toast('Fullscreen is not supported in this browser')}catch(e){this.toast('Fullscreen is unavailable')}};
  $('#saveBtn').onclick=()=>this.saveProject();$('#libraryBtn').onclick=()=>this.library();$('#closeLibrary').onclick=()=>$('#libraryDialog').close();$('.close-dialog').onclick=()=>$('#libraryDialog').close();$('#importBtn').onclick=()=>$('#importFile').click();$('#importFile').onchange=e=>this.importFile(e);
  $('#themeBtn').onclick=()=>this.switchTheme(document.body.classList.contains('light')?'dark':'light');
  document.querySelectorAll('[data-theme-set]').forEach(btn=>btn.onclick=(e)=>{e.preventDefault();this.switchTheme(btn.dataset.themeSet)});
  $('#inspectorToggle').onclick=()=>{const open=$('#app').classList.toggle('settings-open');$('#inspectorToggle').setAttribute('aria-expanded',String(open));if(open){$('#inspector').scrollIntoView({block:'start',behavior:'instant'});$('#inspectorControls .section-title')?.focus({preventScroll:true})}};
  $('#inspectorClose').onclick=()=>{$('#app').classList.remove('settings-open');$('#inspectorToggle').setAttribute('aria-expanded','false');$('#workspace').scrollIntoView({block:'start',behavior:'instant'});$('#inspectorToggle').focus({preventScroll:true})};
  const menu=$('#moreMenu');
  menu.addEventListener('click',e=>{if(e.target.closest('button'))menu.open=false});
  document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false});

  this.canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;this.canvas.setPointerCapture(e.pointerId);const {x,y}=this.coords(e);this.active.pointerDown?.(x,y);this.activePointer=e.pointerId});
  this.canvas.addEventListener('pointermove',e=>{const{x,y}=this.coords(e);this.active.pointerMove?.(x,y)});
  const release=()=>this.stopInteraction();
  this.canvas.addEventListener('pointerup',release);this.canvas.addEventListener('pointercancel',release);this.canvas.addEventListener('lostpointercapture',release);
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();return}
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
    if(this.homeActive)return;
    if(e.code==='Space'&&!e.target.closest('button,summary,a')){e.preventDefault();this.togglePlay()}
    if(e.key==='r'&&!e.ctrlKey&&!e.metaKey)this.restart();
    if(e.key==='ArrowRight'&&this.mode==='algorithms')this.active.step(1);
    if(e.key==='ArrowLeft'&&this.mode==='algorithms')this.active.step(-1)
  })
 }

 coords(e){const r=this.canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*this.w/r.width,y:(e.clientY-r.top)*this.h/r.height}}
 resize(){const r=this.canvas.getBoundingClientRect();if(r.width<1||r.height<1)return;let dpr=Math.min(window.devicePixelRatio||1,2);this.w=r.width;this.h=r.height;this.canvas.width=Math.round(r.width*dpr);this.canvas.height=Math.round(r.height*dpr);this.ctx.setTransform(dpr,0,0,dpr,0,0);this.api.w=this.w;this.api.h=this.h;$('#canvasMetrics').textContent=`${Math.floor(this.w)} × ${Math.floor(this.h)}`;this.active?.resize?.()}
 stopInteraction(){
  this.active?.pointerUp?.();
  const id=this.activePointer;this.activePointer=null;
  if(id!==null&&this.canvas.hasPointerCapture?.(id))this.canvas.releasePointerCapture(id);
 }
 restart(){
  if(this.active.restart)this.active.restart();else if(this.active.reset)this.active.reset();else this.active.generate?.();
  this.toast(this.mode==='posters'?'Poster regenerated':'Simulation reset');
 }
 navigate(mode,changeHash=true){
  this.stopInteraction();
  if(mode==='home'||mode===''){
    if(!this.homeActive)this.active?.unmount?.();
    this.homeActive=true;this.playing=false;document.body.classList.add('home-active');if(changeHash&&location.hash!=='#/home')location.hash='/home';this.gallery?.start();return;
  }
  if(!INFO[mode])mode='kinetic';
  const comingFromHome=Boolean(this.homeActive);
  if(!comingFromHome)this.active?.unmount?.();
  this.homeActive=false;document.body.classList.remove('home-active');this.gallery?.stop();this.mode=mode;this.active=this.engines[mode];this.setPlaying(true);
  $('#app').dataset.engine=mode;$('#engineSelect').value=mode;
  $('#workspaceTitle').textContent=$('#engineSelect').selectedOptions[0].textContent;$('#workspaceDesc').textContent=INFO[mode][2];
  $('#canvasLabel').textContent='CANVAS / '+(['kinetic','particles','posters','algorithms'].indexOf(mode)+1).toString().padStart(2,'0');
  $('#restartBtn').textContent=mode==='posters'?'Regenerate':'Reset';$('#sendToPoster').hidden=mode==='posters';
  if(changeHash&&location.hash!==`#/${mode}`)location.hash=`/${mode}`;
  this.resize();this.active.mount();this.controls();$('#inspectorControls').scrollTop=0;
 }
 controls(){
  const el=$('#inspectorControls'),focused=el.contains(document.activeElement)?document.activeElement:null,scroll=el.scrollTop;
  const focusId=focused?.id,dataKey=focused?.getAttributeNames().find(name=>name.startsWith('data-')),dataValue=dataKey?focused.getAttribute(dataKey):null;
  el.innerHTML=this.active.controls();this.active.bind(el);
  const firstVisit=!this.collapsedSections[this.mode],collapsed=this.collapsedSections[this.mode]||new Set();
  el.querySelectorAll('.section').forEach((section,index)=>{
    const header=section.querySelector(':scope > .section-title');
    if(!header)return;
    const key=header.textContent.replace(/⌄/g,'').trim();
    if(firstVisit&&index>=2)collapsed.add(key);
    const isClosed=collapsed.has(key);
    section.classList.toggle('is-collapsed',isClosed);
    header.setAttribute('aria-expanded',String(!isClosed));
    const content=section.querySelector('.section-content');if(content){content.id=`settings-${this.mode}-${index}`;header.setAttribute('aria-controls',content.id)}
    header.addEventListener('click',()=>{
      const closed=section.classList.toggle('is-collapsed');
      header.setAttribute('aria-expanded',String(!closed));
      if(closed)collapsed.add(key);else collapsed.delete(key);
      this.collapsedSections[this.mode]=collapsed;
    });
  });
  this.collapsedSections[this.mode]=collapsed;
  const target=focusId?document.getElementById(focusId):dataKey?[...el.querySelectorAll(`[${dataKey}]`)].find(node=>node.getAttribute(dataKey)===dataValue):null;
  target?.focus({preventScroll:true});el.scrollTop=scroll;
 }
 setPlaying(value){this.playing=Boolean(value);$('#playBtn').textContent=this.playing?'Pause':'Play';$('#playBtn').setAttribute('aria-pressed',String(this.playing));$('#playbackLabel').textContent=this.playing?'Running':'Paused'}
 togglePlay(){if(this.mode!=='posters')this.setPlaying(!this.playing)}
 frame(t){let dt=clamp((t-this.last)/1000,0,.04);this.last=t;if(this.w&&this.h)this.ctx.setTransform(this.canvas.width/this.w,0,0,this.canvas.height/this.h,0,0);if(!this.homeActive&&this.w&&this.h){try{this.active.render(this.playing?dt*this.speed:0,this.ctx,this.w,this.h)}catch(e){console.error('Render error',e);this.toast('Rendering error: '+e.message);this.setPlaying(false)}}this.anim=requestAnimationFrame(n=>this.frame(n))}
 async exportPNG(){try{await this.fontsReady;if(this.mode==='posters')await png(this.active.exportCanvas(),'motion-lab-poster.png');else await png(this.canvas,`motion-lab-${this.mode}.png`);this.toast('PNG exported successfully')}catch(e){this.toast('Export failed: '+e.message)}}
 sendPoster(){if(this.mode==='posters')return;try{const data=this.canvas.toDataURL('image/png');this.engines.posters.makeImage(data);this.navigate('posters');this.toast('Canvas transferred to Poster Machine as an editable image layer')}catch(e){this.toast('Transfer failed: '+e.message)}}
 async exportJPG(){if(this.mode!=='posters')return;try{await this.fontsReady;let canvas=this.active.exportCanvas();let blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('JPEG encoding failed')),'image/jpeg',.94));download(blob,'motion-lab-poster.jpg');this.toast('JPEG exported successfully')}catch(e){this.toast(e.message)}}
 async record(){if(this.recording)return this.toast('Recording is already in progress');this.recording=true;this.toast('Recording 5 seconds…');try{await record(this.canvas,5);this.toast('WebM recording saved')}catch(e){this.toast(e.message)}finally{this.recording=false}}
 exportProject(){let data={app:'MOTION LAB',version:1,engine:this.mode,name:this.mode.toUpperCase()+' '+new Date().toLocaleDateString(),state:this.active.getState()};json(data,'motion-lab-'+this.mode+'.json');this.toast('Editable project JSON exported')}
 dialogChoice(dialog){return new Promise(resolve=>{dialog.returnValue='';dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true});dialog.showModal()})}
 async projectName(title,initial){
  const dialog=$('#nameDialog'),input=$('#projectName');$('#nameDialogTitle').textContent=title;input.value=initial;
  const choice=this.dialogChoice(dialog);input.focus();input.select();
  return await choice==='save'?(input.value.trim()||initial):null;
 }
 async saveProject(){
  try{
   const defaultName=(this.mode==='posters'?'Poster':$('#engineSelect').selectedOptions[0].textContent)+' '+new Date().toLocaleDateString();
   const name=await this.projectName('Save project',defaultName);if(name===null)return;
   const now=new Date().toISOString();
   await projects.put({id:uniqueId(),name,engine:this.mode,version:1,created:now,updated:now,state:this.active.getState()});
   this.toast('Saved to your local project library');
  }catch(e){this.toast('Save failed: '+e.message)}
 }
 async library(){
  try{
   const list=await projects.getAll(),el=$('#libraryList');
   el.innerHTML=list.length?list.sort((a,b)=>b.updated.localeCompare(a.updated)).map(p=>`<div class="project-row"><div><b>${esc(p.name)}</b><small>${esc(INFO[p.engine]?.[3]||'Unknown')} · ${new Date(p.updated).toLocaleDateString()}</small></div><div class="button-row"><button class="action-button" data-load="${esc(p.id)}">Open</button><button class="action-button" data-duplicate="${esc(p.id)}">Copy</button><button class="action-button" data-rename="${esc(p.id)}">Rename</button><button class="action-button" data-delete="${esc(p.id)}">Delete</button></div></div>`).join(''):'<div class="empty-message">No saved projects yet. Save something to see it here.</div>';
   const perform=fn=>async()=>{try{await fn()}catch(e){this.toast('Project update failed: '+e.message)}};
   el.querySelectorAll('[data-load]').forEach(b=>b.onclick=perform(async()=>{const p=await projects.get(b.dataset.load);if(p){this.navigate(p.engine);this.active.loadState(p.state);$('#libraryDialog').close();this.toast('Project loaded')}}));
   el.querySelectorAll('[data-delete]').forEach(b=>b.onclick=perform(async()=>{
    const p=await projects.get(b.dataset.delete);if(!p)return;$('#confirmMessage').textContent=`Delete “${p.name}” from this device?`;
    if(await this.dialogChoice($('#confirmDialog'))!=='delete')return;
    await projects.delete(p.id);await this.library();
   }));
   el.querySelectorAll('[data-duplicate]').forEach(b=>b.onclick=perform(async()=>{const p=await projects.get(b.dataset.duplicate);if(p){p.id=uniqueId();p.name+=' (copy)';p.created=new Date().toISOString();p.updated=p.created;await projects.put(p);await this.library()}}));
   el.querySelectorAll('[data-rename]').forEach(b=>b.onclick=perform(async()=>{const p=await projects.get(b.dataset.rename);if(!p)return;const name=await this.projectName('Rename project',p.name);if(name!==null){p.name=name;p.updated=new Date().toISOString();await projects.put(p);await this.library()}}));
   if(!$('#libraryDialog').open)$('#libraryDialog').showModal();else $('#libraryDialog .close-dialog').focus();
  }catch(e){this.toast('Library error: '+e.message)}
 }
 async importFile(e){let f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>12_000_000)return this.toast('Project file is too large');try{let obj=safeJSON(JSON.parse(await f.text()));this.navigate(obj.engine);this.active.loadState(obj.state);this.toast('Imported '+INFO[obj.engine][3])}catch(err){this.toast('Could not import project: '+err.message)}}
 toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(this.msgTimer);this.msgTimer=setTimeout(()=>el.classList.remove('show'),3200)}
}
window.motionLab=new App();
