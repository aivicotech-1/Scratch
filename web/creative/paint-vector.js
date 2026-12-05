/* SVG conversion uses the project's pinned Scratch Paper.js; artwork remains local. */
(() => {
 'use strict';const M=StudioPaintModel,scope=new paper.PaperScope();scope.setup(document.createElement('canvas'));scope.view.autoUpdate=false;
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 function safeSVG(text){
  if(text.length>5000000||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Choose an SVG smaller than 5 MB without external entities.');
  const doc=new DOMParser().parseFromString(text,'image/svg+xml');if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw Error('Invalid SVG drawing.');
  const allowed=new Set('svg g path rect circle ellipse line polyline polygon defs linearGradient radialGradient stop title desc text tspan style use symbol'.split(' '));
  if(doc.querySelectorAll('*').length>10000)throw Error('SVG contains too many elements.');
  for(const el of doc.querySelectorAll('*')){
   if(!allowed.has(el.localName))throw Error('SVG '+el.localName+' is not supported for vector editing.');
   for(const a of [...el.attributes]){
    if(/^on|^data-/i.test(a.name)){el.removeAttribute(a.name);continue;}
    if(/href$/i.test(a.name)&&!/^#[\w:.-]+$/.test(a.value))throw Error('SVG external references are not supported.');
    if(/url\(/i.test(a.value)&&!/^(?:[^u]|u(?!rl\())*url\(\s*['"]?#[\w:.-]+['"]?\s*\)[^u]*$/i.test(a.value))throw Error('SVG external paint references are not supported.');
   }
   if(el.localName==='style'&&(/@import|url\((?!\s*['"]?#)/i.test(el.textContent)))throw Error('SVG external styles are not supported.');
  }
  return new XMLSerializer().serializeToString(doc);
 }
 function color(c){return c&&!c.gradient?c.toCSS(true):'none';}
 function gradient(c,item){if(!c?.gradient)return undefined;const point=p=>{const q=item.localToGlobal(p);return [q.x,q.y];};return {radial:!!c.gradient.radial,origin:point(c.origin),destination:point(c.destination),stops:c.gradient.stops.map(s=>[s.color.toCSS(true),s.offset??0])};}
 function parse(text){
  scope.activate();scope.project.clear();const clean=safeSVG(text),root=scope.project.importSVG(clean,{insert:false,expandShapes:true,applyMatrix:true});const result=[];
  try{
   function walk(item,opacity=1){if(!item.visible||item.clipMask)return;opacity*=item.opacity;
    if(item.clipped){const mask=item.children.find(c=>c.clipMask);if(!mask||item.children.some(c=>!c.clipMask&&!mask.bounds.contains(c.bounds)))throw Error('SVG clipping outside the canvas is not supported for vector editing.');}
    if(item.className==='Path'||item.className==='CompoundPath'){
     const paths=(item.className==='Path'?[item]:item.children).filter(p=>p.segments.length).map(p=>({closed:!!p.closed,nodes:p.segments.map(s=>{const a=p.localToGlobal(s.point),i=p.localToGlobal(s.point.add(s.handleIn)),o=p.localToGlobal(s.point.add(s.handleOut));return {p:[a.x,a.y],i:[i.x-a.x,i.y-a.y],o:[o.x-a.x,o.y-a.y]};})}));
     if(paths.length){const gm=item.globalMatrix,scale=Math.sqrt(Math.abs(gm.a*gm.d-gm.b*gm.c));result.push({type:'path',paths,fill:color(item.fillColor),stroke:color(item.strokeColor),width:Math.min(100,(item.strokeColor?item.strokeWidth:0)*scale),opacity,fillRule:item.fillRule==='evenodd'?'evenodd':'nonzero',fillGradient:gradient(item.fillColor,item),strokeGradient:gradient(item.strokeColor,item)});}return;
    }
    if(item.className==='PointText'){const p=item.localToGlobal(item.point);result.push({type:'text',x:p.x,y:p.y-item.fontSize,w:Math.max(1,item.bounds.width),h:Math.max(1,item.bounds.height),text:item.content,font:item.fontFamily||'Sans Serif',fontSize:Math.max(8,Math.min(240,item.fontSize)),fill:color(item.fillColor),stroke:color(item.strokeColor),width:item.strokeColor?item.strokeWidth:0,opacity});return;}
    if(item.children){for(const child of item.children)walk(child,opacity);return;}
    throw Error('Unsupported SVG item: '+item.className);
   }
   walk(root);if(!result.length)throw Error('SVG contains no editable artwork.');if(result.length>500)throw Error('SVG exceeds the 500-object drawing limit.');return result;
  }finally{root?.remove();scope.project.clear();}
 }
 function convert(o){
  if(o.type==='path')return o;
  let paths;
  if(o.points)paths=[{closed:o.type==='polygon',nodes:o.points.map(p=>({p:[...p],i:[0,0],o:[0,0]}))}];
  else if(['rect','roundrect','ellipse','heart'].includes(o.type)){
   const {x,y,w,h}=o;let tag;
   if(o.type==='ellipse')tag=`<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${w/2}" ry="${h/2}"/>`;
   else if(o.type==='heart')tag=`<path d="M${x+w/2} ${y+h} C${x-w*.4} ${y+h*.35} ${x+w*.1} ${y-h*.2} ${x+w/2} ${y+h*.25} C${x+w*.9} ${y-h*.2} ${x+w*1.4} ${y+h*.35} ${x+w/2} ${y+h}"/>`;
   else tag=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.type==='roundrect'?Math.min(w,h)*.15:0}"/>`;
   paths=parse(`<svg xmlns="http://www.w3.org/2000/svg">${tag}</svg>`)[0].paths;
  }else paths=[{closed:true,nodes:M.vertices(o.type,o).map(p=>({p,i:[0,0],o:[0,0]}))}];
  if(['brush','line'].includes(o.type))o.fill='none';delete o.points;Object.assign(o,{type:'path',paths});return o;
 }
 function smooth(path,index){const ns=path.nodes,n=ns[index],prev=ns[(index-1+ns.length)%ns.length],next=ns[(index+1)%ns.length];const dx=(next.p[0]-prev.p[0])/6,dy=(next.p[1]-prev.p[1])/6;n.i=(!path.closed&&index===0)?[0,0]:[-dx,-dy];n.o=(!path.closed&&index===ns.length-1)?[0,0]:[dx,dy];}
 function split(path,index,t=.5){const a=path.nodes[index],b=path.nodes[(index+1)%path.nodes.length],mix=(a,b)=>a.map((v,i)=>v+(b[i]-v)*t),p0=a.p,p1=a.p.map((v,i)=>v+a.o[i]),p2=b.p.map((v,i)=>v+b.i[i]),p3=b.p,q0=mix(p0,p1),q1=mix(p1,p2),q2=mix(p2,p3),r0=mix(q0,q1),r1=mix(q1,q2),p=mix(r0,r1);a.o=q0.map((v,i)=>v-p0[i]);b.i=q2.map((v,i)=>v-p3[i]);path.nodes.splice(index+1,0,{p,i:r0.map((v,i)=>v-p[i]),o:r1.map((v,i)=>v-p[i])});}
 function paint(c,g){const a=g.origin,b=g.destination,gradient=g.radial?c.createRadialGradient(...a,0,...a,Math.max(.001,Math.hypot(b[0]-a[0],b[1]-a[1]))):c.createLinearGradient(...a,...b);for(const [color,offset]of g.stops)gradient.addColorStop(offset,color);return gradient;}
 function exportSVG(objects){let body='',defs='',id=0;
  function gradientDef(g){const n='gradient'+(++id),a=g.origin,b=g.destination;defs+=g.radial?`<radialGradient id="${n}" gradientUnits="userSpaceOnUse" cx="${a[0]}" cy="${a[1]}" r="${Math.hypot(b[0]-a[0],b[1]-a[1])}">`:`<linearGradient id="${n}" gradientUnits="userSpaceOnUse" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}">`;defs+=g.stops.map(([c,t])=>`<stop offset="${t}" stop-color="${escape(c)}"/>`).join('')+(g.radial?'</radialGradient>':'</linearGradient>');return `url(#${n})`;}
  for(const original of objects){const o=M.clone(original),transform=M.matrix(o).join(' '),fill=o.fillGradient?gradientDef(o.fillGradient):o.fill||'none',stroke=o.strokeGradient?gradientDef(o.strokeGradient):o.stroke||'none';let content;
   if(o.type==='image')content=`<image x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" href="${escape(o.src)}"/>`;
   else if(o.type==='text')content=`<text font-family="${escape(o.font||'Arial')}" font-size="${o.fontSize}" dominant-baseline="text-before-edge">${String(o.text).split('\n').map((s,i)=>`<tspan x="${o.x}" y="${o.y+i*o.fontSize*1.2}">${escape(s)}</tspan>`).join('')}</text>`;
   else{convert(o);content=`<path d="${M.pathData(o)}" fill-rule="${o.fillRule||'nonzero'}"/>`;}
   let item=`<g transform="matrix(${transform})" fill="${escape(['brush','line'].includes(original.type)?'none':fill)}" stroke="${escape(stroke)}" stroke-width="${o.width||0}" stroke-linecap="round" stroke-linejoin="round" opacity="${o.opacity??1}">${content}</g>`;
   if(original.type==='eraser'){const mask='erase'+(++id);item=`<g transform="matrix(${transform})" fill="none" stroke="black" stroke-width="${o.width||12}" stroke-linecap="round">${content}</g>`;defs+=`<mask id="${mask}" maskUnits="userSpaceOnUse" x="0" y="0" width="960" height="720"><rect width="960" height="720" fill="white"/>${item}</mask>`;body=`<g mask="url(#${mask})">${body}</g>`;}else body+=item;
  }
  // Embedded model preserves editability (including erasers/images) on reimport.
  const model=escape(JSON.stringify({format:'block-studio-paint',version:1,name:'SVG drawing',width:960,height:720,objects}));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="720" viewBox="0 0 960 720"><metadata id="blocks-orbit-paint">${model}</metadata><defs>${defs}</defs>${body}</svg>`;
 }
 function importSVG(text){const doc=new DOMParser().parseFromString(text,'image/svg+xml'),meta=doc.querySelector('metadata[id="blocks-orbit-paint"]');if(meta)return M.validate(JSON.parse(meta.textContent)).objects;return parse(text);}
 window.OrbitPaintVector={parse:importSVG,convert,smooth,split,paint,exportSVG};
})();
