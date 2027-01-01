
import {toAttribute,toText} from '../../../../packages/parts/src/values.ts';
export function writeAttribute(part:any,value:any):void{ if(value===part.value)return; part.value=value; const text=toAttribute(value); if(text===null)part.element.removeAttribute(part.hole.name); else part.element.setAttribute(part.hole.name,text); }
export function writeProperty(part:any,value:any):void{ const current=part.hole.editable?part.element[part.hole.name]:part.value; if(value!==current){part.value=value;part.element[part.hole.name]=value;} }
export function writeContent(part:any,value:any):void{
  if(value===part.value)return; const next=typeof value==='function'?value():null; const group=part.group; const oldText=group?'':toText(part.value); part.value=value; part.group=next;
  if(next){part.place.replace(next.nodes,(parent:any,before:any)=>{parent.insertBefore(next.nodes.root,before)})}
  else{const text=toText(value); if(text)part.place.write(text,oldText!==''); else if(group||oldText)part.place.clear();}
  group?.dispose();
}
