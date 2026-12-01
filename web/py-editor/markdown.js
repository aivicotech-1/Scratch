/* Render Markdown with an explicit element/attribute allowlist. No raw HTML, images or scripts. */
window.OrbitMarkdown=(target,source)=>{
 const parsed=new DOMParser().parseFromString(marked.parse(String(source)), 'text/html'),allowed=new Set('P H1 H2 H3 H4 H5 H6 STRONG EM DEL CODE PRE BLOCKQUOTE UL OL LI HR BR TABLE THEAD TBODY TR TH TD A'.split(' '));
 function safe(node){
  if(node.nodeType===Node.TEXT_NODE)return document.createTextNode(node.textContent);
  if(node.nodeType!==Node.ELEMENT_NODE)return document.createDocumentFragment();
  if(!allowed.has(node.tagName))return document.createTextNode(node.textContent);
  const el=document.createElement(node.tagName.toLowerCase());
  if(node.tagName==='A'){const href=node.getAttribute('href')||'';if(/^(https?:\/\/|#)/i.test(href)){el.href=href;el.target='_blank';el.rel='noopener noreferrer';}}
  for(const child of node.childNodes)el.append(safe(child));return el;
 }
 target.replaceChildren(...[...parsed.body.childNodes].map(safe));
};
