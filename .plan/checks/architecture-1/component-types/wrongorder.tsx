
import type {Component,Live,Readables,Signals,Use} from './base.ts';
declare function component<P={},M={},R={}>(def:{init?:(props:P,use:Use)=>M; view:(props:P,model:M,refs:R)=>JSX.Element; runtime?:(props:Readables<P>,model:Signals<M>,refs:Live<R>)=>void|(()=>void)}):Component<P>;
export const RuntimeFirst=component({
 runtime:(props,{query},refs)=>{query.value=refs.p.textContent;props.query},
 view:(_,{query},refs:{p:HTMLParagraphElement})=><p ref={refs.p}>{query}</p>,
 init:({query=''}:{query?:string})=>({query})});
