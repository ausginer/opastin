
import {ServerCursor} from '../../../../packages/parts/src/server-cursor.ts';import {hydrateAttribute,hydrateProperty,hydrateContent,hydrateList} from './hydrate.ts';
export class Cursor extends ServerCursor{ hydrate(h:any,p:any,v:any){ if(h.kind==='attribute')hydrateAttribute(p,v);else if(h.kind==='property')hydrateProperty(p,v,this);else if(h.list)hydrateList(p,v,this);else hydrateContent(p,v,this); } }
