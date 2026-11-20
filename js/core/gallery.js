/* Homepage dual-theme gallery with dependency-free spring physics and live canvas previews. */
export class Gallery {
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
