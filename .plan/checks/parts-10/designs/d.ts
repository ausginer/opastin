
import {AttributePart} from './d/attribute-part.ts';import {PropertyPart} from './d/property-part.ts';import {ContentPart} from './d/content-part.ts';import {ListPart} from './d/list-part.ts';
const init=(h:any,target:any,make:any,v:any,c:any,k?:any,r?:any)=>{const p=c?c.hydrate(h,target,v,k,r):make(); if(!c)p.write(v); return (x:any)=>p.write(x)};
export const attribute=(n:any,h:any,v:any,c:any)=>{const e=n.element();return init(h,e,()=>new AttributePart(e,h.name),v,c)};
export const property=(n:any,h:any,v:any,c:any)=>{const e=n.element();return init(h,e,()=>new PropertyPart(e,h),v,c)};
export const content=(n:any,h:any,v:any,c:any)=>{const e=n.place();return init(h,e,()=>new ContentPart(e),v,c)};
export const list=(n:any,h:any,v:any,c:any,k:any,r:any)=>{const e=n.place();return init(h,e,()=>new ListPart(e,k,r),v,c,k,r)};
