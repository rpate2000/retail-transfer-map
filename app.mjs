import {stores,defaults,allocate,csv,money} from './model.mjs';
const $=id=>document.getElementById(id),form=$('settings');
const labels={day:'Snapshot day',district:'Receiving district',category:'Product family',floor:'Donor floor',target:'Recipient target',eta:'Maximum transit',budget:'Freight budget',policy:'Dispatch priority'};
const policies={distance:'Earliest arrival',value:'Highest unit contribution'};
let previous=null, current=null, timer;
const map=$('map'), replay=$('replay-flow');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let routeKey=null, paintKey=null, pending=false, motion=[];
let onScreen=!('IntersectionObserver' in window);
function stopFlow(){for(const a of motion)a.cancel();motion=[];}
function playFlow(){
 if(!pending||!onScreen||reduce.matches||replay.disabled)return;
 pending=false;stopFlow();
 for(const pulse of map.querySelectorAll('[data-flow-pulse]')){
  if(typeof pulse.animate!=='function')continue;
  motion.push(pulse.animate([
   {opacity:0,strokeDashoffset:.18},
   {opacity:1,strokeDashoffset:.02,offset:.18},
   {opacity:.74,strokeDashoffset:-.76,offset:.82},
   {opacity:0,strokeDashoffset:-1.03}
  ],{duration:+pulse.dataset.flowMs,delay:+pulse.dataset.flowDelay,easing:'linear'}));
 }
}
if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>{
  onScreen=entries[0].isIntersecting;
  if(onScreen)playFlow();
 },{threshold:.2});
 observer.observe(map);
}
replay.addEventListener('click',()=>{pending=true;playFlow();});
reduce.addEventListener?.('change',()=>{
 stopFlow();pending=false;replay.disabled=reduce.matches||!map.querySelector('[data-flow-pulse]');
});
const read=()=>{const d=new FormData(form);return Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,typeof v==='number'?Number(d.get(k)):d.get(k)]));};
const val=(kind,x)=>kind==='policy'?policies[x]:kind==='budget'?'$'+x:['floor','target','eta'].includes(kind)?x+' days':x;
function el(name,text){const a=document.createElement(name);a.textContent=text;return a;}
function draw(r,o){
 const markup=[];
 markup.push('<defs><marker id="arrow" markerUnits="userSpaceOnUse" viewBox="0 0 5 5" markerWidth="10" markerHeight="10" refX="4.5" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="#774168"/></marker></defs>');
 const sBy=new Map(stores.map(x=>[x.id,x])), count=new Map();
 for(const a of r.lines){const k=a.sourceId+'>'+a.destinationId;const current=count.get(k)||{a:a.sourceId,b:a.destinationId,q:0,days:a.days};current.q+=a.qty;count.set(k,current);}
 const routes=[...count.values()].sort((a,b)=>b.q-a.q||a.a-b.a||a.b-b.b);
 const visible=routes.slice(0,12).map((route,rank)=>({...route,rank}));
 const nextKey=visible.map(({a,b,q,days})=>[a,b,q,days].join(':')).join('|');
 const paint=nextKey+'#'+o.district+'#'+routes.length;
 if(paint===paintKey&&routeKey===nextKey)return;
 const changed=routeKey!==nextKey;
 paintKey=paint;routeKey=nextKey;
 stopFlow();
 replay.disabled=reduce.matches||!visible.length;
 pending=changed&&visible.length>0&&!reduce.matches;
 const max=visible[0]?.q||1;
 const description=visible.slice(0,3).map(({a,b,q})=>sBy.get(a).name+' → '+sBy.get(b).name+': '+q+' units').join('; ');
 $('chart-desc').textContent=visible.length?'Largest drawn lanes: '+description+'. Arrow thickness shows relative units within this view. The audit table gives SKU-level evidence.':'No active routes for these selections. The current snapshot remains visible.';
 for(let i=0;i<4;i++){
  const y=30+i*77, district=stores[i*5].district, inScope=o.district==='All'||o.district===district;
  markup.push(`<rect x="12" y="${y}" width="510" height="69" rx="2" fill="${inScope?'#efdba82b':'#dcced347'}"/><path d="M13 ${y+70}H522" stroke="#8b667b" stroke-opacity=".38" stroke-dasharray="3 5"/><text x="19" y="${y+14}" fill="#58415a" font-size="10" font-family="monospace" letter-spacing="1.1">${district.toUpperCase()}</text>`);
 }
 for(const {a,b,q,days,rank} of [...visible].reverse()){
  const s=sBy.get(a),d=sBy.get(b), dx=d.x-s.x,dy=d.y-s.y, v=Math.hypot(dx,dy),tx=d.x-10*dx/v,ty=d.y-10*dy/v;
  const path=`M${s.x} ${s.y}Q${(s.x+d.x)/2+dy*.17} ${(s.y+d.y)/2-dx*.17} ${tx} ${ty}`;
  const width=1.6+4.4*Math.sqrt(q/max);
  markup.push(`<path class="lane-direction" data-units="${q}" d="${path}" fill="none" stroke="#774168" stroke-width="${width}" stroke-opacity=".72" marker-end="url(#arrow)"><title>${s.name} to ${d.name}: ${q} units in ${days} transit days</title></path><path class="lane-pulse" aria-hidden="true" data-flow-pulse="" data-flow-ms="${610+Math.min(days,5)*83}" data-flow-delay="${rank*17}" d="${path}" pathLength="1" stroke-width="${Math.max(1.4,width*.57)}"/>`);
 }
 for(const {x,y,name,district} of stores){
  const active=o.district==='All'||district===o.district;
  markup.push(`<circle cx="${x}" cy="${y}" r="7" stroke="#3b5241" stroke-width="1.4" fill="${active?'#e6b941':'#fff9e8'}"/><text x="${x}" y="${y+22}" font-size="12" font-weight="650" text-anchor="middle" fill="#33223c">${name}</text>`);
 }
 map.querySelectorAll(':scope > :not(title):not(desc)').forEach(e=>e.remove());
 map.insertAdjacentHTML('beforeend',markup.join(''));
 $('legend').textContent=routes.length?`Showing ${Math.min(routes.length,12)} of ${routes.length} active store routes. Thicker arrows represent more units within this view. Brief pulses show travel direction, not speed or unit count. The transfers below list SKU-level evidence.`:'No eligible transfers under these constraints. Increase budget or transit, or compare a different snapshot.';
 playFlow();
}
function update(event){
 const o=read();for(const k of ['day','floor','target','budget'])$(k+'-val').textContent=val(k,o[k]);
 const result=allocate(o),alt={...o,policy:o.policy==='value'?'distance':'value'},alternative=allocate(alt);
 draw(result,o);
 const div=document.createDocumentFragment(), max=Math.max(1,result.units,alternative.units);
 for(const [i,[r,policy]] of [[result,o.policy],[alternative,alt.policy]].entries()){
  const d=el('div','');d.className='compare';d.append(el('strong',policies[policy]+(i?' · comparison':' · selected')),el('div',r.units+' units · '+money(r.cost)+' freight'));
  const bar=el('div','');bar.className='bar'+(i?' alt':'');bar.setAttribute('aria-hidden','true');const inside=el('span','');inside.style.width=100*r.units/max+'%';bar.append(inside);d.append(bar,el('div',money(r.net)+' modeled contribution'));div.append(d);
 }
 $('comparison').replaceChildren(div);$('shortfall').textContent=result.unmet.toLocaleString()+' units remain below target after whole-case transfers. '+money(result.totalRemainingBudget)+' freight budget remains.';
 const changed=previous?Object.keys(labels).filter(k=>o[k]!==previous.o[k]):[];
 const scope=['day','district','category'];
 const prefix=changed.some(k=>scope.includes(k))?(changed.some(k=>!scope.includes(k))?'Scope and scenario changed. ':'Scope changed. '):changed.length?'Scenario changed. ':'';
 const text=!previous?'Baseline: '+result.units+' moved; '+money(result.net)+' modeled contribution. The policy comparison holds all other settings constant.':
   (event==='reset'?'Reset to baseline':changed.length?prefix+changed.map(k=>labels[k]+': '+val(k,previous.o[k])+' → '+val(k,o[k])).join('; '):'Settings unchanged')+
   '. Units moved '+previous.r.units+' → '+result.units+'; modeled contribution '+money(previous.r.net)+' → '+money(result.net)+'.';
 $('change').textContent=text;
 if(event){clearTimeout(timer);timer=setTimeout(()=>$('announce').textContent=text,430);}
 $('table-note').textContent=result.lines.length?`Showing the first ${Math.min(24,result.lines.length)} of ${result.lines.length} transfer lines in dispatch order. Download the complete evidence with the scenario settings.`:'No transfer rows. The downloadable CSV is not available for an empty decision.';
 $('csv').disabled=!result.lines.length;const rows=document.createDocumentFragment();
 for(const a of result.lines.slice(0,24)){
  const tr=el('tr','');const head=el('th',a.source+' → '+a.destination);head.scope='row';tr.append(head);
  for(const cell of [`SKU-${String(a.sku).padStart(2,'0')}`,a.qty+' units (pack '+a.pack+')',a.days+' d',money(a.cost),money(a.net)])tr.append(el('td',cell));
  rows.append(tr);
 }
 $('rows').replaceChildren(rows);previous={o,r:result};current={o,result,alternative};
}
form.addEventListener('input',()=>update('input'));
$('reset').addEventListener('click',()=>{form.reset();update('reset');});
$('csv').addEventListener('click',()=>{
 const u=URL.createObjectURL(new Blob(['\ufeff',csv(current.result,current.o,current.alternative)],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=u;a.download='retail-transfer-evidence-day-'+current.o.day+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
});
update();
