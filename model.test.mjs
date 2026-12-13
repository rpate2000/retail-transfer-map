import test from 'node:test';
import assert from 'node:assert/strict';
import {allocate,csv,defaults,stores,products,position,lane} from '../docs/model.mjs';
test('published baselines reproduce and alternative trades unit coverage for contribution',()=>{
 const a=allocate(defaults),b=allocate({...defaults,policy:'value'});
 assert.deepEqual([a.units,a.cost,a.net,a.lines.length],[530,24874,497566,42]);
 assert.deepEqual([b.units,b.cost,b.net,b.lines.length],[440,24840,792892,40]);
 assert.equal(a.units+a.unmet,b.units+b.unmet);
});
test('zero freight budget returns readable empty audit without sending stock',()=>{
 const a=allocate({...defaults,budget:0});assert.equal(a.lines.length,0);assert.equal(a.totalRemainingBudget,0);assert(a.unmet>0);
});
test('combined controls obey lane, scope, case pack, margins and aggregate stock guards',()=>{
 const o={...defaults,day:74,district:'Coast',category:'Travel',floor:3,target:3,eta:2,budget:150,policy:'value'};
 const r=allocate(o);assert(r.lines.length>0);assert(r.cost<=o.budget*100);
 const out=new Map(),into=new Map();
 for(const a of r.lines){
  const v=products.find(p=>p.id===a.sku),s=stores.find(x=>x.id===a.sourceId),d=stores.find(x=>x.id===a.destinationId);
  const l=lane(o.day,s,d);
  assert.equal(v.category,'Travel');assert.equal(d.district,'Coast');assert(l.open);assert(l.days<=2);
  assert.equal(a.qty%v.pack,0);assert.equal(a.net,a.qty*(v.margin-l.cost));
  const key=(x)=>x.id+'|'+v.id, add=(map,x)=>map.set(key(x),(map.get(key(x))||0)+a.qty);add(out,s);add(into,d);
  const left=position(o.day,s,v),right=position(o.day,d,v);
  assert(out.get(key(s))<=left.onHand-left.demand*3);
  assert(into.get(key(d))<=right.demand*3-right.onHand);
 }
 const sum=(k)=>r.lines.reduce((n,c)=>n+c[k],0);
 assert.deepEqual([sum('qty'),sum('cost'),sum('net')],[r.units,r.cost,r.net]);
 const raw=csv(r,o,allocate({...o,policy:'distance'}));assert.equal(raw.trim().split('\r\n').length,r.lines.length+1);
});
test('closed lanes or freight above margin disallow otherwise valid synthetic moves',()=>{
 const sim={stores:stores.slice(0,2),products:products.slice(0,1),position:(_,s)=>({onHand:s.id===1?60:0,demand:6})};
 for(const rule of [{open:false,cost:20},{open:true,cost:1000}])
  assert.equal(allocate(defaults,{...sim,lane:()=>({...rule,days:1})}).units,0);
 assert.equal(allocate(defaults,{...sim,lane:()=>({open:true,cost:20,days:1})}).units,24);
});
test('day and priority produce deterministic but distinct evidence',()=>{
 assert.deepEqual(allocate(defaults),allocate(defaults));
 assert.notDeepEqual(allocate(defaults).lines,allocate({...defaults,day:17,policy:'value'}).lines);
});
