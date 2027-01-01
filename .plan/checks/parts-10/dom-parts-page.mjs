// The browser's side of probe.mjs: what browsers have of the DOM Parts proposal, and of processing instructions.
const g=(n)=>typeof globalThis[n];
const r={Part:g('Part'),ChildNodePart:g('ChildNodePart'),NodePart:g('NodePart'),AttributePart:g('AttributePart'),DocumentPartRoot:g('DocumentPartRoot'),getPartRoot:typeof document.getPartRoot,NodePartPI:g('ProcessingInstruction')};
const d=document.createElement('div');d.innerHTML='<?marker name=a?>x<?start name=b?>y<?end?>';r.pi=[...d.childNodes].map(n=>n.nodeType+':'+n.nodeName+':'+n.nodeValue);
try{const h=document.createElement('div');h.setHTMLUnsafe('<div parseparts>{{#}}a{{/}}</div>');r.parse=h.innerHTML}catch(e){r.parse=String(e)}
window.result=r;