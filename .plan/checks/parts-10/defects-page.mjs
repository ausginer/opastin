// The browser's side of probe.mjs: writes that start during another write of a list, and a write before finish().
import * as P from '../../../packages/parts/src/index.ts';
const {FreshNodes, ServerNodes, ServerCursor, ListPart, ContentPart, PropertyPart, AttributePart, renderToString} = P;
const host=(h='')=>{const e=document.createElement('div');e.innerHTML=h;document.body.append(e);return e;};
const LI={chunks:['<li><input value="','"></li>'],holes:[]};
const ROW={chunks:['<li><input','></li>'],holes:[{kind:'attribute',name:'value'}]};
const LIST={chunks:['<ul>','</ul>'],holes:[{kind:'content'}]};
const disposed=[];
const mkRow=(T)=>(item)=>{const nodes=new FreshNodes(T);const a=new AttributePart(nodes.element(),T===ROW?'value':'name');a.write(String(item.id));return {nodes,update(){},dispose(){disposed.push(item.id)}}};
const list=(T)=>{const n=new FreshNodes(LIST);const part=new ListPart(n.place(),i=>i.id,mkRow(T));const h=host();h.append(n.root);return {part,ul:h.firstChild};};
const ids=(...a)=>a.map(id=>({id}));
const res={};
const attempt=(name,fn)=>{try{res[name]=fn()}catch(e){res[name]='THROWS '+e.name+': '+e.message}};
const show=ul=>[...ul.children].map(c=>c.getAttribute('name')??c.querySelector('input')?.getAttribute('value'));

attempt('blur on remove: removing the row with the focused field, blur handler writes the list',()=>{
  disposed.length=0;
  const {part,ul}=list(ROW); part.write(ids(1,2,3));
  const input=ul.children[1].querySelector('input'); let fired=0;
  input.addEventListener('blur',()=>{fired++; part.write(ids(1,3,4));});
  input.focus();
  part.write(ids(1,3));
  const now=show(ul); let after; try{part.write(ids(1,3));after=show(ul)}catch(e){after='THROWS '+e.message}
  return {focused:fired, dom:now, expectedEither:'[1,3] or [1,3,4]', afterNextWrite_1_3:after, disposed:[...disposed]};
});
let onConnect=null;
customElements.define('x-row',class extends HTMLElement{connectedCallback(){onConnect?.(this)}});
const XROW={chunks:['<x-row','></x-row>'],holes:[{kind:'attribute',name:'name'}]};
attempt('connectedCallback of a new row writes the list',()=>{
  disposed.length=0;
  const {part,ul}=list(XROW); part.write(ids(1));
  let once=true; onConnect=()=>{if(once){once=false;part.write(ids(1,2,3));}};
  part.write(ids(1,2)); onConnect=null;
  const now=show(ul); part.write(ids(1,2)); const after=show(ul);
  return {dom:now, last:'[1,2,3] was the last write', afterNextWrite_1_2:after, disposed:[...disposed]};
});
attempt('ContentPart: connectedCallback writes the same place',()=>{
  const T={chunks:['<p>a','b</p>'],holes:[{kind:'place'}]};
  const n=new FreshNodes(T); const part=new ContentPart(n.place()); const h=host(); h.append(n.root);
  onConnect=()=>{onConnect=null; part.write('done');};
  part.write(()=>({nodes:new FreshNodes({chunks:['<x-row></x-row>'],holes:[]}),dispose(){}})); onConnect=null;
  return h.innerHTML;
});
attempt('a write between hydrate() and finish() of a property the server could not write',()=>{
  const H={kind:'property',name:'data',server:'nothing'};
  const T={chunks:['<x-row','></x-row>'],holes:[H]};
  const h=host(renderToString({template:T,values:[1]}));
  const c=new ServerCursor(h); const s=new ServerNodes(T,c); const el=s.element(); const part=new PropertyPart(el,H);
  part.hydrate('old',c); s.end(); part.write('new'); const before=el.data; c.finish(); return {beforeFinish:before, afterFinish:el.data, lastWritten:'new'};
});
attempt('empty content of an element: nodes inside',()=>{
  const T={chunks:['<b>','</b>'],holes:[{kind:'content'}]};
  const n=new FreshNodes(T); const f=new ContentPart(n.place()); f.write(null); const fh=host(); fh.append(n.root);
  const fresh=n.root.childNodes.length; f.write('a'); f.write(null); const cleared=n.root.childNodes.length;
  const h=host('<b></b>'); const c=new ServerCursor(h); const s=new ServerNodes(T,c); new ContentPart(s.place()).hydrate(null,c); s.end(); c.finish();
  return {fresh, freshThenCleared:cleared, hydrated:h.firstChild.childNodes.length};
});
attempt('order of connect and disconnect when a template is replaced',()=>{
  const run=(T)=>{const log=[];class A extends HTMLElement{connectedCallback(){log.push('connect '+this.id)}disconnectedCallback(){log.push('disconnect '+this.id)}}
    const tag='x-a'+Math.random().toString(36).slice(2).replace(/[^a-z]/g,'q');customElements.define(tag,A);
    const mk=(id,two)=>()=>({nodes:new FreshNodes({chunks:['<'+tag+' id="'+id+'"></'+tag+'>'+(two?'<i></i>':'')],holes:[]}),dispose(){}});
    const out={};
    for(const two of [false,true]){log.length=0;const n=new FreshNodes(T);const p=new ContentPart(n.place());const h=host();h.append(n.root);p.write(mk('old',two));log.length=0;p.write(mk('new',two));out[two?'two roots':'one root']=log.join(', ')}
    return out;};
  return {place_alone:run({chunks:['<p>','</p>'],holes:[{kind:'place'}]}),place_with_neighbors:run({chunks:['<p>a','b</p>'],holes:[{kind:'place'}]})};
});
attempt('Mismatch identity',()=>{const e=new P.Mismatch('a','b');return [e.name,String(e),Object.keys(e)]});
attempt('a wrong attribute name passed twice',()=>{const n=new FreshNodes(ROW);new AttributePart(n.element(),'title').write('1');return n.root.outerHTML});
window.result=res;
