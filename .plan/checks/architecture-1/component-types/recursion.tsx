
import type {Component,Live,Readables,Signals,Use} from './base.ts';
declare function component<P={},M={},R={}>(def:{init?:(props:P,use:Use)=>M; view:(props:P,model:M,refs:R)=>JSX.Element; runtime?:(props:Readables<P>,model:Signals<M>,refs:Live<R>)=>void|(()=>void)}):Component<P>;
type Node={id:string;kids:readonly Node[]};
export const Inferred=component({view:({node}:{node:Node})=><ul>{node.kids.map(k=><li key={k.id}><Inferred node={k}/></li>)}</ul>});
export const Annotated:Component<{node:Node}>=component({view:({node}:{node:Node})=><ul>{node.kids.map(k=><li key={k.id}><Annotated node={k}/></li>)}</ul>});
export const InferredInit=component({init:()=>({open:true}),view:({node}:{node:Node},{open})=><ul>{open&&node.kids.map(k=><li key={k.id}><InferredInit node={k}/></li>)}</ul>});
export function Fn({node}:{node:Node}){return <ul>{node.kids.map(k=><li key={k.id}><Fn node={k}/></li>)}</ul>}
