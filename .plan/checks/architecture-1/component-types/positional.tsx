
import type {Component,Live,Readables,Signals,Use} from './base.ts';
declare function component<P,M,R>(init:(props:P,use:Use)=>M, view:(props:P,model:M,refs:R)=>JSX.Element, runtime:(props:Readables<P>,model:Signals<M>,refs:Live<R>)=>void|(()=>void)):Component<P>;
type Country={code:string;name:string}; type Props={countries:readonly Country[];query?:string}; type Refs={query:HTMLInputElement;empty:HTMLParagraphElement|null};
export const A=component(({query=''}:Props)=>({query}),({countries},{query},refs:Refs)=>{const n:string=query; return <main><input ref={refs.query} value={n}/>{countries.map(c=><li key={c.code}>{c.name}</li>)}</main>},
 (props,{query},refs)=>{refs.query.addEventListener('input',()=>{query.value=refs.query.value}); const e:HTMLParagraphElement|null=refs.empty.value;
 // @ts-expect-error a number is not the model's string
 query.value=1;
 // @ts-expect-error no such prop
 props.nope;
 });
export const use=<A countries={[]}/>;
// @ts-expect-error a required prop is missing
export const bad=<A/>;
