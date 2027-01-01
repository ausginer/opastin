// Where can the code of hydration be? node .plan/checks/parts-10/designs/where-hydration-is.mjs
import * as pw from 'playwright';import {rolldown} from 'rolldown';import {brotliCompressSync} from 'node:zlib';import {createServer} from 'node:http';import {app} from './gen.mjs';
const ENTRY=new URL('entry.ts',import.meta.url).pathname;
const bundle=async(code,o)=>{const x=await rolldown({input:ENTRY,plugins:[{name:'e',load:i=>i===ENTRY?code:null,resolveId:i=>i===ENTRY?i:null}]});return (await x.generate(o)).output[0].code};
const names={a:'classes today',b:'functions, component names both',c:'functions, hydration injected',d:'classes, hydration injected'};
for(const o of [{list:true,hyd:false},{list:false,hyd:false},{list:true,hyd:true},{list:false,hyd:true}])for(const v of 'abcd'){const c=await bundle(app(v,o),{format:'esm',minify:true});console.log((o.hyd?'mount+hydrate':'mount only   ')+(o.list?' with list   ':' without list'),names[v].padEnd(34),c.length,brotliCompressSync(c).length,'Mismatch in it:',/Expected /.test(c))}
let js='';for(const v of 'abcd')js+=await bundle(app(v,{list:true,hyd:true}),{format:'iife',name:'V'+v,minify:true})+';\n';
js+=await bundle("import {renderToString} from '../../../../packages/parts/src/render-to-string.ts';import {ROW,ROOT} from './t.ts';export const html=(m:any)=>renderToString({template:ROOT as any,values:[m.title,m.rows.map((i:any)=>({template:ROW as any,values:[i.cls,i.label,i.val]}))]});",{format:'iife',name:'VS',minify:true});
const s=createServer((_,q)=>{q.writeHead(200,{'content-type':'text/html'});q.end('<!doctype html><body><div id=h></div>')});await new Promise(f=>s.listen(0,f));
const br=await pw.chromium.launch();const t=await br.newPage();await t.goto('http://localhost:'+s.address().port);await t.addScriptTag({content:js});
console.log(JSON.stringify(await t.evaluate(()=>{
 const h=document.getElementById('h');const mk=(n,o=0)=>({title:'t'+o,rows:Array.from({length:n},(_,i)=>({id:i,cls:'c'+(i+o),label:'l'+(i+o),val:'v'+(i+o)}))});
 const Vs={a:Va,b:Vb,c:Vc,d:Vd};const ok={};
 for(const [k,V] of Object.entries(Vs)){const m=mk(5),m2=mk(7,3);m2.rows.reverse();h.innerHTML=VS.html(m);const before=[...h.querySelectorAll('*')];const u=V.hydrate(h,m);const kept=before.every((e,i)=>e===h.querySelectorAll('*')[i]);u(m2);const a=h.innerHTML.replaceAll('<!---->','');V.mount(h,m2);ok[k]={kept,same:a.replace(/ value="[^"]*"/g,'')===h.innerHTML.replaceAll('<!---->','').replace(/ value="[^"]*"/g,'')}}
 const T={};const big=mk(1000),big2=mk(1000,1),html=VS.html(big);
 for(let i=0;i<80;i++)for(const k of i%2?['a','b','c','d']:['d','c','b','a']){const V=Vs[k];const d=document.createElement('div');let t0=performance.now();const u=V.mount(d,big);const t1=performance.now();u(big2);const t2=performance.now();d.innerHTML=html;const t3=performance.now();V.hydrate(d,big);const t4=performance.now();const x=T[k]??={create:[],update:[],hydrate:[]};x.create.push(t1-t0);x.update.push(t2-t1);x.hydrate.push(t4-t3)}
 const q=a=>a.sort((x,y)=>x-y)[a.length>>2].toFixed(2);return {ok,ms:Object.fromEntries(Object.entries(T).map(([k,x])=>[k,Object.fromEntries(Object.entries(x).map(([n,a])=>[n,q(a)]))]))}
}),null,1));await br.close();s.close();
