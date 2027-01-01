
import {AttributePart} from '../../../../packages/parts/src/attribute-part.ts';import {PropertyPart} from '../../../../packages/parts/src/property-part.ts';import {ContentPart} from '../../../../packages/parts/src/content-part.ts';import {ListPart} from '../../../../packages/parts/src/list-part.ts';
const init=(part:any,value:any,c:any)=>{if(c)part.hydrate(value,c);else part.write(value);return part};
export const attribute=(n:any,h:any,v:any,c:any)=>{const p=init(new AttributePart(n.element(),h.name),v,c);return (x:any)=>p.write(x)};
export const property=(n:any,h:any,v:any,c:any)=>{const p=init(new PropertyPart(n.element(),h),v,c);return (x:any)=>p.write(x)};
export const content=(n:any,h:any,v:any,c:any)=>{const p=init(new ContentPart(n.place()),v,c);return (x:any)=>p.write(x)};
export const list=(n:any,h:any,v:any,c:any,k:any,r:any)=>{const p=init(new ListPart(n.place(),k,r),v,c);return (x:any)=>p.write(x)};
