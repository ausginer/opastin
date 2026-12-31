
import type {Component,Live,Readables,Signals,Use} from './base.ts';
declare function component<P={},M={},R={}>(def:{init?:(props:P,use:Use)=>M; view:(props:P,model:M,refs:R)=>JSX.Element; runtime?:(props:Readables<P>,model:Signals<M>,refs:Live<R>)=>void|(()=>void)}):Component<P>;
type Country={code:string;name:string}; type Props={countries:readonly Country[];query?:string}; type Refs={query:HTMLInputElement;empty:HTMLParagraphElement|null};
export const All=component({
 init:({query=''}:Props)=>({query}),
 view:({countries},{query},refs:Refs)=>{const n:string=query; return <main><input ref={refs.query} value={n}/>{countries.map(c=><li key={c.code}>{c.name}</li>)}</main>},
 runtime:(props,{query},refs)=>{refs.query.addEventListener('input',()=>{query.value=refs.query.value}); const e:HTMLParagraphElement|null=refs.empty.value;
 // @ts-expect-error a number is not the model's string
 query.value=1;
 // @ts-expect-error no such prop
 props.nope;
 }});
export const Methods=component({
 init({query=''}:Props){return {query}},
 view({countries},{query},refs:Refs){const n:string=query; return <main><input ref={refs.query} value={n}/>{countries.map(c=><li key={c.code}>{c.name}</li>)}</main>},
 runtime(props,{query},refs){const s:string=refs.query.value; query.value=s;
 // @ts-expect-error a number is not the model's string
 query.value=1;
 }});
export const ViewOnly=component({view:({name}:{name:string})=><p>{name}</p>});
export const ViewRuntime=component({view:({name}:{name:string},_,refs:{p:HTMLParagraphElement})=><p ref={refs.p}>{name}</p>, runtime:(props,_,refs)=>{const s:string=props.name.value; refs.p.append(s)}});
export const InitView=component({init:(_:{count:number},use)=>({t:1}), view:({count},{t})=><p>{count+t}</p>});
export const u=[<All countries={[]}/>,<Methods countries={[]} query="a"/>,<ViewOnly name="a"/>,<ViewRuntime name="b"/>,<InitView count={1}/>,<ViewOnly key="1" name="a"/>];
// @ts-expect-error a required prop is missing
export const b1=<All/>;
// @ts-expect-error a wrong prop type
export const b2=<ViewOnly name={1}/>;
