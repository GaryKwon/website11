import {canvasFont,clamp,rand,range,select,controlSection,button,palettes,esc} from '../core/util.js';
export const PARTICLE_PRESETS=['Galaxy','Fireworks','Snowfall','Rainfall','Smoke','Fire','Magnetic Field','Gravitational Orbit','Particle Fountain','Flow Field','Particle Explosion','Cursor Swarm'];
export const PARTICLE_TOOLS=['Attract','Repel','Vortex','Paint','Erase','Move Emitter'];
export class ParticleEngine{
 constructor(api){this.api=api;this.state={preset:0,count:1200,rate:100,lifetime:8,speed:1,gravity:.2,drag:.995,wind:0,strength:1,radius:125,size:2,opacity:.88,trail:.18,palette:0,background:'#08090c',quality:'High',tool:'Attract',emitters:[{id:1,x:.5,y:.5,rate:90,spread:1,speed:1}],selectedEmitter:0};this.particles=[];this.pointer={x:-999,y:-999,down:false,moved:false};this.time=0;this.acc=0;this.strokes=[];this.lastStroke=null;this.lastPos=null;this.recentPositions=[];this.spawnAcc=[];this.recycleIndex=0;this.dragEmitter=-1}
 mount(){this.reset();this.api.hint('Move the cursor to shape particles. Click to paint.');}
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
     ctx.fillStyle='#ffffffbb';ctx.font=canvasFont(10);ctx.fillText('E'+(i+1),ex+16,ey-8);
   });
 }
 ctx.fillStyle='#ffffff77';ctx.font=canvasFont(10);ctx.fillText(`${this.particles.length} ACTIVE / ${PARTICLE_PRESETS[p].toUpperCase()}`,20,h-39)}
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
 controls(){
  const s=this.state;
  const simulation=select('parPreset','Preset',PARTICLE_PRESETS.map((p,i)=>[String(i),p]),String(s.preset))
   +range('parCount','Particle budget',s.count,100,5000,100)+range('parSpeed','Speed',s.speed,.2,3,.1);
  const interaction=`<div class="chip-list">${PARTICLE_TOOLS.map(t=>`<button type="button" data-par-tool="${t}" aria-pressed="${s.tool===t}" class="chip ${s.tool===t?'active':''}">${t}</button>`).join('')}</div>`
   +range('parRadius','Brush radius',s.radius,15,300,1,'px')+range('parStrength','Force strength',s.strength,.1,4,.1);
  const appearance=select('parQuality','Quality',['Low','Medium','High','Ultra'],s.quality)+range('parSize','Particle size',s.size,.5,5,.1)
   +range('parOpacity','Opacity',s.opacity,.1,1,.05)+range('parTrail','Trail fade',s.trail,.03,1,.01);
  const forces=range('parGravity','Gravity',s.gravity,0,3,.1)+range('parWind','Wind direction',s.wind,-5,5,.1)+range('parDrag','Drag',s.drag,.90,1,.005);
  const emitters=`<div class="button-row">${button('parAdd','Add emitter')}${button('parRemove','Remove')}</div>`
   +select('parEmitter','Selected emitter',s.emitters.map((e,i)=>[String(i),'Emitter '+(i+1)]),String(s.selectedEmitter))
   +range('parRate','Spawn rate',s.emitters[s.selectedEmitter]?.rate||50,1,300,1)+range('parSpread','Spread',s.emitters[s.selectedEmitter]?.spread||1,.1,4,.1)
   +range('parEmitterX','Emitter X',(s.emitters[s.selectedEmitter]?.x||.5)*100,0,100,1,'%')+range('parEmitterY','Emitter Y',(s.emitters[s.selectedEmitter]?.y||.7)*100,0,100,1,'%')
   +`<p class="help-text">Emitters set the source position for the fountain preset.</p>`;
  const color=`<div class="chip-list">${palettes.map((p,i)=>`<button type="button" class="chip ${s.palette===i?'active':''}" data-par-palette="${i}" aria-pressed="${s.palette===i}" aria-label="Palette ${i+1}"><span class="palette-row">${p.map(c=>`<span class="palette-swatch" style="background:${c}"></span>`).join('')}</span></button>`).join('')}</div>`
   +`<div class="field"><label class="field-label" for="parBg">Background</label><input id="parBg" type="color" value="${s.background}"></div>`
   +`<div class="button-row">${button('parReset','Reseed')}${button('parRec','Record 5s')}${button('parClear','Clear paint')}</div>`;
  return controlSection('Simulation',simulation)+controlSection('Interaction',interaction)+controlSection('Appearance',appearance)
   +controlSection('Forces',forces)+controlSection('Emitters',emitters)+controlSection('Color & export',color);
 }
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
