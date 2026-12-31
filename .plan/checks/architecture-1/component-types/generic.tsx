
import type {Component,Live,Readables,Signals,Use} from './base.ts';
declare function component<P={},M={},R={}>(def:{init?:(props:P,use:Use)=>M; view:(props:P,model:M,refs:R)=>JSX.Element; runtime?:(props:Readables<P>,model:Signals<M>,refs:Live<R>)=>void|(()=>void)}):Component<P>;
export const List=component({view:<T,>({items,label}:{items:readonly T[];label:(i:T)=>string})=><ul>{items.map(i=><li key={label(i)}>{label(i)}</li>)}</ul>});
export const ok=<List items={[1,2]} label={(n:number)=>n.toFixed()}/>;
export function FnList<T>({items,label}:{items:readonly T[];label:(i:T)=>string}){return <ul>{items.map(i=><li key={label(i)}>{label(i)}</li>)}</ul>}
export const ok2=<FnList items={[1,2]} label={(n)=>n.toFixed()}/>;
