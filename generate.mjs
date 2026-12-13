import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {allocate,csv,defaults,lane,position,products,stores} from '../docs/model.mjs';
const out=resolve(process.argv[2]||'generated');mkdirSync(out,{recursive:true});
const write=(name,rows)=>writeFileSync(resolve(out,name),rows.join('\n')+'\n');
write('stores.csv',['id,name,district,x,y',...stores.map(s=>[s.id,s.name,s.district,s.x,s.y].join(','))]);
write('products.csv',['id,category,pack,unit_margin_cents',...products.map(p=>[p.id,p.category,p.pack,p.margin].join(','))]);
let pos=['day,store,sku,demand,on_hand'],ln=['day,source,destination,transit_days,unit_cost_cents,lane_open'];
for(let d=1;d<=168;d++){
 for(const s of stores)for(const k of products){const z=position(d,s,k);pos.push([d,z.store,z.sku,z.demand,z.onHand].join(','));}
 for(const s of stores)for(const t of stores)if(s.id!==t.id){const z=lane(d,s,t);ln.push([d,z.source,z.destination,z.days,z.cost,Number(z.open)].join(','));}
}
write('snapshots.csv',pos);write('lanes.csv',ln);
const a=allocate(defaults), b=allocate({...defaults,policy:'value'});
writeFileSync(resolve(out,'day168-earliest.csv'),csv(a,defaults,b));
writeFileSync(resolve(out,'day168-contribution.csv'),csv(b,{...defaults,policy:'value'},a));
console.log(JSON.stringify({snapshot_rows:pos.length-1,lane_rows:ln.length-1,earliest:a.units,contribution:b.units}));
