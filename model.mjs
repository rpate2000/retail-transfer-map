export const stores=Array.from({length:20},(_,i)=>({id:i+1,x:(i%5)*105+57,y:Math.floor(i/5)*77+55,name:['Aster','Birch','Cedar','Dune','Elm','Fern','Grove','Harbor','Iron','Juniper','Keel','Linden','Maple','North','Orchard','Pine','Quartz','Reed','Sage','Willow'][i],district:['North','Central','South','Coast'][Math.floor(i/5)]}));
export const products=Array.from({length:60},(_,i)=>({id:i+1,category:['Essentials','Home','Travel'][Math.floor(i/20)],pack:[4,6,8,12][i%4],margin:175+(i*173)%1900}));
function noise(d,s,k,n){let h=(d*1000003+s*283009+k*1091+n*7919)^0x63794d11;h=Math.imul(h^(h>>>16),0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);return (h^(h>>>16))>>>0}
export function position(day,s,p){const demand=1+noise(day,s.id,p.id,0)%13;return {day,store:s.id,sku:p.id,demand,onHand:Math.max(0,demand*2+(noise(day,s.id,p.id,1)%61)-28+(s.id%3===0?17:0))}}
export function lane(day,a,b){const distance=Math.abs(a.x-b.x)/105+Math.abs(a.y-b.y)/77;
 return {day,source:a.id,destination:b.id,days:1+Math.floor(distance/2)+(noise(day,a.id,b.id,2)%2),cost:28+distance*13+noise(day,a.id,b.id,3)%39,open:noise(day,a.id,b.id,4)%19!==0}}
export const defaults={day:168,district:'All',category:'All',floor:3,target:4,eta:3,budget:250,policy:'distance'};
const cmp=(a,b)=>a-b;
export function allocate(o, universe={stores,products,position,lane}){
 const {stores:shops,products:items,position:getPos,lane:getLane}=universe;
 const budget=o.budget*100, candidates=[], pos=new Map(), supply=new Map(), need=new Map(), districtTotals=new Map();
 const key=(s,k)=>s+'|'+k;
 const selected=(s)=>o.district==='All'||o.district===s.district;
 for(const p of items.filter(p=>o.category==='All'||p.category===o.category)){
  for(const s of shops){const z=getPos(o.day,s,p);const k=key(s.id,p.id);pos.set(k,z);supply.set(k,Math.max(0,z.onHand-z.demand*Math.max(o.floor,o.target)));need.set(k,selected(s)?Math.max(0,z.demand*o.target-z.onHand):0);}
  for(const src of shops)for(const dst of shops){
   if(src.id===dst.id||supply.get(key(src.id,p.id))<p.pack||need.get(key(dst.id,p.id))<p.pack)continue;
   const l=getLane(o.day,src,dst);
   if(!l.open||l.days>o.eta||l.cost>=p.margin)continue;
   candidates.push({src,dst,p,l});
  }
 }
 let unmet=0;for(const n of need.values())unmet+=n;
 const order=(a,b)=>(o.policy==='value'?cmp(b.p.margin-b.l.cost,a.p.margin-a.l.cost)||cmp(a.l.days,b.l.days):cmp(a.l.days,b.l.days)||cmp(a.l.cost,b.l.cost))||cmp(a.p.id,b.p.id)||cmp(a.src.id,b.src.id)||cmp(a.dst.id,b.dst.id);
 candidates.sort(order);
 let cost=0,units=0,net=0;const lines=[];
 for(const {src,dst,p,l} of candidates){
  const sk=key(src.id,p.id),dk=key(dst.id,p.id), a=pos.get(sk),b=pos.get(dk);
  const qty=p.pack*Math.floor(Math.min(supply.get(sk),need.get(dk),(budget-cost)/l.cost)/p.pack);
  if(qty<=0)continue;
  supply.set(sk,supply.get(sk)-qty);need.set(dk,need.get(dk)-qty);cost+=qty*l.cost;units+=qty;net+=qty*(p.margin-l.cost);
  districtTotals.set(dst.district,(districtTotals.get(dst.district)||0)+qty);
  lines.push({source:src.name,destination:dst.name,sourceId:src.id,destinationId:dst.id,district:dst.district,sku:p.id,pack:p.pack,qty,days:l.days,rate:l.cost,margin:p.margin,cost:qty*l.cost,net:qty*(p.margin-l.cost),sourceSnapshot:a.onHand,sourceDemand:a.demand,destinationSnapshot:b.onHand,destinationDemand:b.demand});
 }
 return {cost,units,net,lines,unmet:unmet-units,totalRemainingBudget:budget-cost,districtTotals};
}
export const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
export function csv(result,o,compare){
 const cols=['sourceId','destinationId','source','destination','district','sku','pack','qty','days','rate','margin','cost','net','sourceSnapshot','sourceDemand','destinationSnapshot','destinationDemand'];
 const meta=['day','policy','budget','floor','target','eta','scopeDistrict','scopeCategory','comparisonUnits'];
 const escape=x=>'"'+String(x).replaceAll('"','""')+'"';
 return [[...cols,...meta].join(','),...result.lines.map(r=>[...cols.map(c=>r[c]),o.day,o.policy,o.budget,o.floor,o.target,o.eta,o.district,o.category,compare.units].map(escape).join(','))].join('\r\n')+'\r\n';
}
