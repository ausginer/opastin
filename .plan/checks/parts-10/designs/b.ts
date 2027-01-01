
import {writeAttribute,writeProperty,writeContent} from './scalar.ts';import {createList,writeList} from './list.ts';
import {hydrateAttribute,hydrateProperty,hydrateContent,hydrateList} from './hydrate.ts';
export const attribute=(n:any,h:any,v:any,c:any,k?:any,r?:any)=>{const p:any={element:n.element(),hole:h,value:undefined};if(c)hydrateAttribute(p,v,c);else writeAttribute(p,v);return (x:any)=>writeAttribute(p,x)};
export const property=(n:any,h:any,v:any,c:any,k?:any,r?:any)=>{const p:any={element:n.element(),hole:h,value:undefined};if(c)hydrateProperty(p,v,c);else writeProperty(p,v);return (x:any)=>writeProperty(p,x)};
export const content=(n:any,h:any,v:any,c:any,k?:any,r?:any)=>{const p:any={place:n.place(),value:undefined,group:null};if(c)hydrateContent(p,v,c);else writeContent(p,v);return (x:any)=>writeContent(p,x)};
export const list=(n:any,h:any,v:any,c:any,k?:any,r?:any)=>{const p:any=createList(n.place(),k,r);if(c)hydrateList(p,v,c);else writeList(p,v);return (x:any)=>writeList(p,x)};
