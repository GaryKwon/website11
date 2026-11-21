import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {PosterEngine} from '../js/engines/posters.js';
import {AlgorithmEngine} from '../js/engines/algorithms.js';

// Evaluate the actual app class without starting a browser or constructing its UI.
const source=readFileSync(new URL('../js/app.js',import.meta.url),'utf8')
  .replace(/^import .*;\r?\n/gm,'')
  .replace('window.motionLab=new App();','globalThis.App=App;');
const context=vm.createContext({console});
vm.runInContext(source,context,{filename:'app.js'});
const App=context.App;
const api=()=>({w:100,h:100,requestControls(){},hint(){},toast(){}});

function appWith(active,mode='posters',pointerId=7){
  const released=[];
  const app=Object.assign(Object.create(App.prototype),{
    active,mode,homeActive:false,activePointer:pointerId,toast(){},
    canvas:{hasPointerCapture:id=>id===pointerId,releasePointerCapture:id=>released.push(id)}
  });
  return {app,released};
}

test('ending an interaction releases capture and stops poster dragging',()=>{
  const poster=new PosterEngine(api());
  poster.stage={x:0,y:0,w:100,h:100};
  poster.pointerDown(10,26);
  assert.ok(poster.drag,'the pointer must start a real layer drag');
  const before=poster.getState();
  const {app,released}=appWith(poster);

  app.stopInteraction();
  poster.pointerMove(60,60);

  assert.deepEqual(poster.getState(),before,'moving after exit must not move the layer');
  assert.equal(poster.drag,null);
  assert.equal(app.activePointer,null);
  assert.deepEqual(released,[7]);
});

test('ending an interaction stops grid painting before the next workspace entry',()=>{
  const algorithm=new AlgorithmEngine(api());
  algorithm.updateMetrics=()=>{};
  algorithm.state.category='Grid';
  algorithm.gridTransform={ox:0,oy:0,cell:10};
  algorithm.pointerDown(55,55);
  assert.equal(algorithm.dragGrid,true);
  assert.equal(algorithm.state.gridWalls.length,1);
  const before=algorithm.state.gridWalls.slice();
  const {app}=appWith(algorithm,'algorithms');

  app.stopInteraction();
  algorithm.pointerMove(65,55);

  assert.deepEqual(algorithm.state.gridWalls,before,'moving after exit must not paint another cell');
  assert.equal(algorithm.dragGrid,false);
  assert.equal(app.activePointer,null);
});

test('ending an interaction without pointer capture remains safe',()=>{
  let releases=0;
  const {app}=appWith({pointerUp(){}},'kinetic',null);
  app.canvas.hasPointerCapture=()=>false;
  app.canvas.releasePointerCapture=()=>releases++;
  assert.doesNotThrow(()=>app.stopInteraction());
  assert.equal(app.activePointer,null);
  assert.equal(releases,0);
});

test('restart regenerates a poster and preserves undo history',()=>{
  const poster=new PosterEngine(api());
  const before=poster.getState();
  const {app}=appWith(poster);

  assert.doesNotThrow(()=>app.restart());
  assert.equal(poster.history.length,1);
  assert.notDeepEqual(poster.getState(),before);
  poster.undo();
  assert.deepEqual(poster.getState(),before,'the regenerated poster must remain undoable');
});

test('restart still resets kinetic and particle simulations',()=>{
  for(const mode of ['kinetic','particles']){
    const active={elapsed:20,reset(){this.elapsed=0}};
    const {app}=appWith(active,mode);
    app.restart();
    assert.equal(active.elapsed,0,mode+' should restart its simulation');
  }
});

test('restart resets the algorithm playback cursor',()=>{
  const algorithm=new AlgorithmEngine(api());
  algorithm.updateMetrics=()=>{};
  algorithm.index=5;
  algorithm.timer=.3;
  const {app}=appWith(algorithm,'algorithms');
  app.restart();
  assert.equal(algorithm.index,0);
  assert.equal(algorithm.timer,0);
});
