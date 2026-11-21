import test from 'node:test';
import assert from 'node:assert/strict';
import {KineticEngine} from '../js/engines/kinetic.js';

function engineAt(w,h){
 const ctx={font:'',measureText(text){
  const size=Number(this.font.match(/([\d.]+)px/)[1]);
  const width=Array.from(text).reduce((sum,ch)=>sum+(ch===' '?.3:ch.codePointAt(0)>127?1:.62)*size,0);
  return {width};
 }};
 return new KineticEngine({ctx,w,h});
}

function horizontalBounds(glyphs){
 return {left:Math.min(...glyphs.map(g=>g.hx-g.w/2)),right:Math.max(...glyphs.map(g=>g.hx+g.w/2))};
}

test('mobile typography fits the canvas while preserving the requested font size',()=>{
 const engine=engineAt(356,400);
 engine.reset();
 const bounds=horizontalBounds(engine.glyphs);
 assert.ok(bounds.left>=356*.06-1e-8);
 assert.ok(bounds.right<=356*.94+1e-8);
 assert.ok(engine.glyphs.every(g=>g.s<87&&g.s>0));
 assert.equal(engine.active.size,87);
 assert.equal(engine.getState().size,87);
});

test('desktop typography keeps its requested size',()=>{
 const engine=engineAt(1000,600);
 engine.reset();
 assert.ok(engine.glyphs.every(g=>g.s===87));
 assert.equal(engine.active.size,87);
});

test('multiline Unicode text fits width and height without splitting code points',()=>{
 const engine=engineAt(320,180);
 engine.active.text='한글 테스트\nMOTION LAB\n🙂🌍✨\n안녕하세요\nこんにちは\nMORE TEXT';
 engine.active.size=160;
 engine.reset();
 const glyphs=engine.glyphs,bounds=horizontalBounds(glyphs);
 assert.ok(bounds.left>=320*.06-1e-8&&bounds.right<=320*.94+1e-8);
 const top=Math.min(...glyphs.map(g=>g.hy-g.s*.8));
 const bottom=Math.max(...glyphs.map(g=>g.hy+g.s*.2));
 assert.ok(bottom-top<=180*.8+1e-8);
 assert.equal(glyphs.filter(g=>g.ch==='🙂').length,1);
 assert.ok(glyphs.every(g=>Number.isFinite(g.hx)&&Number.isFinite(g.hy)&&g.s>0));
 assert.equal(engine.active.size,160);
});

test('resizing from mobile to desktop restores the requested size',()=>{
 const engine=engineAt(320,350);
 engine.reset();
 assert.ok(engine.glyphs[0].s<87);
 engine.api.w=1000;engine.api.h=600;
 engine.resize();
 assert.ok(engine.glyphs.every(g=>g.s===87));
});

test('blank lines and empty text reset safely',()=>{
 const engine=engineAt(320,350);
 for(const text of ['', '\n\n', 'A\n\n🙂']){
  engine.active.text=text;
  assert.doesNotThrow(()=>engine.reset());
  assert.ok(engine.glyphs.every(g=>Number.isFinite(g.s)&&Number.isFinite(g.hx)&&Number.isFinite(g.hy)));
 }
});
