import test from 'node:test';
import assert from 'node:assert/strict';
import {runSort,runGraph,runGrid,nextDataStructure,SORTING,GRAPHS} from '../js/engines/algorithm-core.js';
for(const method of SORTING){for(const input of [[],[5],[3,2,1],[1,1,1],[7,-5,0,12,-1,7],[0,15,0,11,2],Array.from({length:38},(_,i)=>(i*37)%51-22)]){test(method+' / '+input.join(','),()=>{let expected=input.slice().sort((a,b)=>a-b);let result=runSort(method,input);assert.deepEqual(result.result,expected);assert.deepEqual(input,input.slice());assert.ok(result.steps.length>=2)})}}
const graph={nodes:[0,1,2,3,4].map(id=>({id,x:id/5,y:0})),edges:[{a:0,b:1,w:1},{a:1,b:2,w:2},{a:2,b:3,w:2},{a:3,b:4,w:3},{a:0,b:3,w:8}]};
for(const name of GRAPHS){test('graph '+name,()=>{const g={...graph,directed:name==='Topological Sort'};let res=runGraph(name,g,0,4);assert.ok(res.steps.length>=1);assert.ok(res.steps.at(-1).desc==='Completed')})}
test('shortest path graph Dijkstra',()=>{let res=runGraph('Dijkstra',graph,0,4);assert.equal(res.distances[4],8)});
test('graph negative Dijkstra rejects',()=>assert.throws(()=>runGraph('Dijkstra',{...graph,edges:[{a:0,b:1,w:-2}]},0,4)));
test('Bellman-Ford negative directed edge',()=>{let r=runGraph('Bellman-Ford',{...graph,directed:true,edges:[{a:0,b:1,w:-2},{a:1,b:2,w:3}]},0,2);assert.equal(r.distances[2],1)});
test('topological sort detects cycle',()=>assert.throws(()=>runGraph('Topological Sort',{...graph,directed:true,edges:[{a:0,b:1,w:1},{a:1,b:0,w:1}]},0,1)));
for(const name of ['BFS Pathfinding','DFS Pathfinding','Dijkstra Pathfinding','A* Pathfinding']){test(name,()=>{let r=runGrid(name,{cols:5,rows:4,walls:[1,6,11],weights:{4:5},start:0,target:19});assert.equal(r.found,true);assert.equal(r.result[0],0);assert.equal(r.result.at(-1),19);assert.ok(r.steps.length>0)})}
test('grid unreachable',()=>{let r=runGrid('BFS Pathfinding',{cols:3,rows:3,walls:[1,3,4],start:0,target:8});assert.equal(r.found,false)});
test('stack / queue operations',()=>{assert.deepEqual(nextDataStructure('Stack',[1,2,3],'Remove',0).data,[1,2]);assert.deepEqual(nextDataStructure('Queue',[1,2,3],'Remove',0).data,[2,3]);});
test('min heap extract',()=>{let r=nextDataStructure('Min Heap',[2,4,3,9,5],'Remove',0);assert.equal(r.data[0],3)});
