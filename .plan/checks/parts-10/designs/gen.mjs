
export const app=(v,{list,hyd})=>`
import {attribute,property,content${list?',list':''}} from './${v}.ts'; import {ROW,ROOT} from './t.ts'; import {FreshNodes} from '../../../../packages/parts/src/fresh-nodes.ts';
${hyd?"import {ServerNodes} from '../../../../packages/parts/src/server-nodes.ts'; "+(v==='c'||v==='d'?"import {Cursor} from './cursor-"+v+".ts';":"import {ServerCursor as Cursor} from '../../../../packages/parts/src/server-cursor.ts';"):''}
const block=(t:any,f:any,c?:any,mk?:any):any=>{const nodes=c?mk(t,c):new FreshNodes(t);const u=f(nodes,c,mk);if(c)nodes.end();return {nodes,update:u,dispose(){}}};
const row=(i:any,c?:any,mk?:any)=>block(ROW,(n:any,c:any)=>{const a=attribute(n,ROW.holes[0],i.cls,c),b=content(n,ROW.holes[1],i.label,c),d=property(n,ROW.holes[2],i.val,c);return (x:any)=>{a(x.cls);b(x.label);d(x.val)}},c,mk);
const root=(m:any,c?:any,mk?:any)=>block(ROOT,(n:any,c:any)=>{const a=content(n,ROOT.holes[0],m.title,c),l=${list?'list(n,ROOT.holes[1],m.rows,c,(i:any)=>i.id,(i:any,c:any)=>row(i,c,mk))':'content(n,ROOT.holes[1],()=>row(m.rows[0]),c)'};return (x:any)=>{a(x.title);l(${list?'x.rows':'()=>row(x.rows[0])'})}},c,mk);
export const mount=(h:any,m:any)=>{const b=root(m);h.replaceChildren(b.nodes.root);return b.update};
${hyd?'export const hydrate=(h:any,m:any)=>{const c=new Cursor(h);const b=root(m,c,(t:any,c:any)=>new ServerNodes(t,c));c.finish();return b.update};':''}
`;
