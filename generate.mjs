import {closeSync,mkdirSync,openSync,writeFileSync,writeSync} from 'node:fs';
import {resolve} from 'node:path';
import {allocate,csv,defaults,lane,position,products,stores} from '../docs/model.mjs';

const flags=process.argv.slice(2);
const full=flags.includes('--full');
const args=flags.filter(x=>x!=='--full');
if(args.length>1||args.some(x=>x.startsWith('--')))throw Error('Usage: node tools/generate.mjs [--full] [output-directory]');
const out=resolve(args[0]||(full?'generated/full':'generated/demo'));mkdirSync(out,{recursive:true});
const days=168;
const storeset=full?Array.from({length:60},(_,i)=>{
 const seed=stores[i%stores.length],annex=Math.floor(i/stores.length);
 return annex?{...seed,id:i+1,name:seed.name+' Annex '+annex,x:seed.x+105*annex,y:seed.y+77*annex}:seed;
}):stores;
const productset=full?Array.from({length:600},(_,i)=>{
 const seed=products[i%products.length];
 return i<products.length?seed:{...seed,id:i+1,pack:[4,6,8,12][i%4],margin:175+i*173%1900};
}):products;
function sink(name,header){
 const fd=openSync(resolve(out,name),'w');
 let chunk=header+'\n',count=0;
 return {
  row(values){chunk+=values.join(',')+'\n';count++;if(chunk.length>=262144){writeSync(fd,chunk);chunk='';}},
  close(){if(chunk)writeSync(fd,chunk);closeSync(fd);return count;}
 };
}
const shops=sink('stores.csv','id,name,district,x,y');
for(const s of storeset)shops.row([s.id,s.name,s.district,s.x,s.y]);
const skus=sink('products.csv','id,category,pack,unit_margin_cents');
for(const p of productset)skus.row([p.id,p.category,p.pack,p.margin]);
const ps=sink('snapshots.csv','day,store,sku,demand,on_hand');
const ls=sink('lanes.csv','day,source,destination,transit_days,unit_cost_cents,lane_open');
for(let day=1;day<=days;day++){
 for(const s of storeset)for(const p of productset){const z=position(day,s,p);ps.row([day,z.store,z.sku,z.demand,z.onHand]);}
 for(const s of storeset)for(const t of storeset)if(s.id!==t.id){const z=lane(day,s,t);ls.row([day,z.source,z.destination,z.days,z.cost,Number(z.open)]);}
}
const counts={days,stores:shops.close(),skus:skus.close(),snapshot_rows:ps.close(),lane_rows:ls.close()};
counts.fact_rows=counts.snapshot_rows+counts.lane_rows;
if(full&&counts.fact_rows<6_000_000)throw Error('Full-scale minimum not met');
const universe={stores:storeset,products:productset,lane,position};
const alt={...defaults,policy:'value'};
const a=allocate(defaults,universe),b=allocate(alt,universe);
writeFileSync(resolve(out,'day168-earliest.csv'),csv(a,defaults,b));
writeFileSync(resolve(out,'day168-contribution.csv'),csv(b,alt,a));
const stats=r=>({units:r.units,freight_cents:r.cost,contribution_cents:r.net,evidence_lines:r.lines.length});
const manifest={profile:full?'full':'demo',...counts,day168:{earliest:stats(a),contribution:stats(b)}};
writeFileSync(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest));
