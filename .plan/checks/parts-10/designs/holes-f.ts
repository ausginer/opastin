
export const attribute=(name:string):any=>({kind:'attribute',name}); export const property=(o:any):any=>({...o,kind:'property'}); export const content=():any=>({kind:'content'}); export const list=(k:any,r:any):any=>({kind:'content',list:true,k,r});
