// What does a hole carry? node .plan/checks/parts-10/designs/what-a-hole-has.mjs
import * as pw from 'playwright';import {rolldown} from 'rolldown';import {brotliCompressSync} from 'node:zlib';import {createServer} from 'node:http';
const ENTRY=new URL('entry.ts',import.meta.url).pathname;
const bundle=async(code,o)=>{const x=await rolldown({input:ENTRY,treeshake:{moduleSideEffects:false},plugins:[{name:'e',load:i=>i===ENTRY?code:null,resolveId:i=>i===ENTRY?i:null}]});return (await x.generate(o)).output[0].code};
const app=(v,{list,mount,hyd,str})=>`
import {attribute,property,content${list?',list':''}} from './holes-${v}.ts';
${mount?"import {create} from './create-"+v+".ts';":''}${hyd?"import {attach,hydrate as hy} from './hydrate-"+v+".ts';":''}${str?"import {renderToString} from '../../../../packages/parts/src/render-to-string.ts';":''}
const ROW={chunks:['<tr','><td>','</td><td><input','></td></tr>'],holes:[attribute('class'),content(),property({name:'value',server:{attribute:'value'},editable:true})]};
const vals=(i:any)=>[i.cls,i.label,i.val];
const row=(i:any,c?:any):any=>{const g:any=${mount?(hyd?'c?attach(ROW,vals(i),c):create(ROW,vals(i))':'create(ROW,vals(i))'):'null'};const u=g.update;g.update=(x:any)=>u(vals(x));return g};
const ROOT={chunks:['<table><caption>','</caption><tbody>','</tbody></table>'],holes:[content(),${list?'list((i:any)=>i.id,row)':'content()'}]};
${mount?`export const mount=(h:any,m:any)=>{const g=create(ROOT,[m.title,${list?'m.rows':'()=>row(m.rows[0])'}]);h.replaceChildren(g.nodes.root);return (x:any)=>g.update([x.title,${list?'x.rows':'()=>row(x.rows[0])'}])};`:''}
${hyd?`export const hydrate=(h:any,m:any)=>{const g=hy(h,ROOT,[m.title,${list?'m.rows':'(c:any)=>row(m.rows[0],c)'}]);return (x:any)=>g.update([x.title,${list?'x.rows':'()=>row(x.rows[0])'}])};`:''}
${str?`export const html=(m:any)=>renderToString({template:ROOT as any,values:[m.title,m.rows.map((i:any)=>({template:ROW as any,values:vals(i)}))]});`:''}
`;
const names={f:'switch by kind, holes are data ',e:'the hole carries the code      ',g:'the hole carries only the class'};
for(const [n,o] of [['mount, list',{mount:1,list:1}],['mount, no list',{mount:1}],['mount+hydrate, list',{mount:1,hyd:1,list:1}],['mount+hydrate, no list',{mount:1,hyd:1}],['string, list',{str:1,list:1}]])for(const v of 'feg'){const c=await bundle(app(v,o),{format:'esm',minify:true});console.log(n.padEnd(24),names[v],c.length,brotliCompressSync(c).length)}
let js='';for(const v of 'feg')js+=await bundle(app(v,{mount:1,list:1,hyd:1,str:1}),{format:'iife',name:'V'+v,minify:true})+';\n';
const s=createServer((_,q)=>{q.writeHead(200,{'content-type':'text/html'});q.end('<!doctype html><body><div id=h></div>')});await new Promise(f=>s.listen(0,f));const br=await pw.chromium.launch();const t=await br.newPage();await t.goto('http://localhost:'+s.address().port);await t.addScriptTag({content:js});
console.log(JSON.stringify(await t.evaluate(()=>{const h=document.getElementById('h');const mk=(n,o=0)=>({title:'t'+o,rows:Array.from({length:n},(_,i)=>({id:i,cls:'c'+(i+o),label:'l'+(i+o),val:'v'+(i+o)}))});const ok={},T={};const clean=()=>h.innerHTML.replaceAll('<!---->','').replace(/ value="[^"]*"/g,'');
for(const [k,V] of Object.entries({f:Vf,e:Ve,g:Vg})){const m=mk(5),m2=mk(7,3);m2.rows.reverse();h.innerHTML=V.html(m);const b=[...h.querySelectorAll('*')];const u=V.hydrate(h,m);const kept=b.every((e,i)=>e===h.querySelectorAll('*')[i]);u(m2);const a=clean();V.mount(h,m2);ok[k]={kept,same:a===clean(),rows:h.querySelectorAll('tr').length}}
const big=mk(1000),big2=mk(1000,1);for(let i=0;i<80;i++)for(const k of i%2?['f','e','g']:['g','e','f']){const V={f:Vf,e:Ve,g:Vg}[k];const d=document.createElement('div');const t0=performance.now();const u=V.mount(d,big);const t1=performance.now();u(big2);const t2=performance.now();const x=T[k]??={create:[],update:[]};x.create.push(t1-t0);x.update.push(t2-t1)}
const q=a=>a.sort((x,y)=>x-y)[a.length>>2].toFixed(2);return {ok,ms:Object.fromEntries(Object.entries(T).map(([k,x])=>[k,Object.fromEntries(Object.entries(x).map(([n,a])=>[n,q(a)]))]))}})));await br.close();s.close();
