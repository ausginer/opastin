
import {AttributePart} from './g/attribute-part.ts';import {PropertyPart} from './g/property-part.ts';import {ContentPart} from './g/content-part.ts';import {ListPart} from './g/list-part.ts';
export const attribute=(name:string):any=>({kind:'attribute',name,Part:AttributePart}); export const property=(o:any):any=>({...o,kind:'property',Part:PropertyPart}); export const content=():any=>({kind:'content',Part:ContentPart}); export const list=(key:any,row:any):any=>({kind:'content',list:true,key,row,Part:ListPart});
